package cn.zanqian.shouzhang;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import java.lang.ref.WeakReference;
import android.util.Base64;
import android.view.WindowInsets;
import android.view.View;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Collections;

public final class JournalActivity extends Activity {
    private static final String HOME="https://appassets.androidplatform.net/index.html";
    private static final int READ=11, WRITE=12;
    private ValueCallback<Uri[]> chooser;
    private String payload;
    private WebView web;
    private static volatile WeakReference<JournalActivity> visible = new WeakReference<>(null);

    static void refreshPayments() {
        JournalActivity a = visible.get();
        if (a == null) return;
        a.runOnUiThread(() -> {
            if (visible.get()==a && !a.isDestroyed() && HOME.equals(a.web.getUrl()))
                a.web.evaluateJavascript("window.syncPayments && window.syncPayments()",null);
        });
    }

    private final class PaymentBridge {
        @JavascriptInterface public String snapshot() { return PaymentInbox.snapshot(JournalActivity.this); }
        @JavascriptInterface public boolean configure(boolean on, int sources) {
            return PaymentInbox.configure(JournalActivity.this,on,sources);
        }
        @JavascriptInterface public boolean acknowledge(String id) {
            return PaymentInbox.acknowledge(JournalActivity.this,id);
        }
        @JavascriptInterface public void dismissOverflow() { PaymentInbox.dismissOverflow(JournalActivity.this); }
        @JavascriptInterface public void checkNotification() {
            runOnUiThread(() -> {
                if (visible.get()==JournalActivity.this && HOME.equals(web.getUrl()))
                    NotificationCheck.start(JournalActivity.this,true);
            });
        }
        @JavascriptInterface public void inspectActive() {
            runOnUiThread(() -> {
                if (visible.get()==JournalActivity.this && HOME.equals(web.getUrl()))
                    PaymentListener.inspectActive();
            });
        }
        @JavascriptInterface public void settings() {
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed() || !HOME.equals(web.getUrl())) return;
                if (Build.VERSION.SDK_INT >= 30) {
                    Intent specific = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                        .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                            PaymentInbox.listener(JournalActivity.this).flattenToString());
                    try { startActivity(specific); return; }
                    catch (ActivityNotFoundException | SecurityException ignored) {}
                }
                try { startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); }
                catch (ActivityNotFoundException | SecurityException e) {
                    message("请在系统设置中搜索通知使用权");
                }
            });
        }
        @JavascriptInterface public void reconnect() { PaymentListener.reconnect(JournalActivity.this); }
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if (code == NotificationCheck.REQUEST) NotificationCheck.start(this,false);
    }

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout root=new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(243,240,252));
        if(Build.VERSION.SDK_INT>=30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets padding=insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(padding.left,padding.top,padding.right,padding.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(243,240,252));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setTextZoom(100);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest req){
                return !HOME.equals(req.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest req){
                if(req.isForMainFrame() && HOME.equals(req.getUrl().toString())) {
                    try{
                        return new WebResourceResponse("text/html","utf-8",200,"OK",
                            Collections.singletonMap("Content-Security-Policy","default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; base-uri 'none'; form-action 'none'"),
                            getAssets().open("index.html"));
                    }catch(IOException ignored){}
                }
                return new WebResourceResponse("text/plain","utf-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(chooser!=null)chooser.onReceiveValue(null);
                chooser=callback;
                boolean image=false;
                for(String type:params.getAcceptTypes()){
                    if(type!=null&&type.startsWith("image/"))image=true;
                }
                if(!openPicker(image)){
                    chooser=null;
                    callback.onReceiveValue(null);
                    message(image?"未找到可用的相册或图片选择器":"未找到系统文件管理器");
                }
                return true;
            }
        });
        web.addJavascriptInterface(new FileExport(),"PocketFiles");
        web.addJavascriptInterface(new CountDisplay(),"CountDisplay");
        web.addJavascriptInterface(new PaymentBridge(),"PaymentInbox");
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        web.loadUrl(HOME);
    }

    private void message(String text){ Toast.makeText(this,text,Toast.LENGTH_SHORT).show(); }

    // The orientation override is local to counting. Restore the user's
    // system setting when the sheet closes, including the Android back key.
    private final class CountDisplay {
        @JavascriptInterface public void orient(String mode){
            final int target;
            if("landscape".equals(mode))target=ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE;
            else if("portrait".equals(mode))target=ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
            else if("auto".equals(mode))target=ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
            else return;
            runOnUiThread(()->{
                if(!isFinishing()&&!isDestroyed()&&HOME.equals(web.getUrl())&&getRequestedOrientation()!=target)
                    setRequestedOrientation(target);
            });
        }
    }

    private boolean openPicker(boolean image){
        if(image){
            // Prefer the phone's gallery and its own album organization.
            Intent gallery=new Intent(Intent.ACTION_PICK)
                .setDataAndType(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,"image/*");
            if(launchPicker(gallery))return true;
            // Also try the system photo picker on devices with a backported picker.
            if(launchPicker(new Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*")))return true;
        }
        return launchPicker(new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType(image?"image/*":"*/*"));
    }

    private boolean launchPicker(Intent intent){
        try{
            startActivityForResult(intent,READ);
            return true;
        }catch(ActivityNotFoundException|SecurityException unavailable){
            return false;
        }
    }

    private final class FileExport {
        @JavascriptInterface public void save(String filename,String mime,String encoded){
            if(encoded==null||filename==null||encoded.length()>24000000||filename.length()>120||
               !(("application/json".equals(mime)&&filename.endsWith(".json"))||
                 ("text/plain".equals(mime)&&filename.endsWith(".txt"))||
                 ("image/png".equals(mime)&&filename.endsWith(".png"))))return;
            runOnUiThread(()->{
                if(isFinishing()||isDestroyed()||payload!=null||!HOME.equals(web.getUrl()))return;
                payload=encoded;
                Intent doc=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime).putExtra(Intent.EXTRA_TITLE,filename);
                try{startActivityForResult(doc,WRITE);}
                catch(ActivityNotFoundException e){payload=null;message("未找到系统文件管理器");}
            });
        }
    }

    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(request==READ&&result==RESULT_OK&&data!=null&&uri==null){
            ClipData items=data.getClipData();
            if(items!=null&&items.getItemCount()==1)uri=items.getItemAt(0).getUri();
        }
        if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
        if(request==READ&&chooser!=null){
            ValueCallback<Uri[]> pending=chooser;
            chooser=null;
            pending.onReceiveValue(uri==null?null:new Uri[]{uri});
        }else if(request==WRITE){
            final String content=payload;
            final Uri destination=uri;
            payload=null;
            if(destination==null)return;
            if(content==null){message("保存已中断，请重新导出");return;}
            new Thread(()->{
                try(OutputStream out=getContentResolver().openOutputStream(destination,"wt")){
                    if(out==null)throw new IOException();
                    out.write(Base64.decode(content,Base64.DEFAULT));
                    out.flush();
                }catch(Exception e){runOnUiThread(()->message("保存失败，请重新选择位置"));return;}
                runOnUiThread(()->message("保存成功"));
            },"journal-export").start();
        }
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("(function(){const d=document.querySelector('#countPicker[open]')||document.querySelector('#countView[open]')||document.querySelector('#prize[open],#dialog[open]')||document.querySelector('#entry[open]');if(d){d.close();return true;}const m=document.querySelector('main');if(m&&m.dataset.page!=='savings'){document.querySelector('#nav [data-value=savings]').click();return true;}return false;})()",result->{
            if(!"true".equals(result))moveTaskToBack(true);
        });
    }
    @Override protected void onResume(){
        super.onResume();
        if(web!=null){
            web.onResume();
            visible=new WeakReference<>(this);
            if (PaymentInbox.enabled(this)) PaymentListener.reconnect(this);
            refreshPayments();
        }
    }
    @Override protected void onPause(){
        if(visible.get()==this)visible.clear();
        if(web!=null)web.onPause();
        super.onPause();
    }
    @Override protected void onDestroy(){
        if(chooser!=null)chooser.onReceiveValue(null);
        if(web!=null){web.removeJavascriptInterface("PaymentInbox");web.removeJavascriptInterface("CountDisplay");web.removeJavascriptInterface("PocketFiles");web.destroy();}
        super.onDestroy();
    }
}
