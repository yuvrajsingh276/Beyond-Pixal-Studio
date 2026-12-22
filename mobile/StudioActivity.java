package studio.beyondpixal.mobile;

import android.app.Activity;
import android.content.Intent;
import android.content.ClipData;
import java.util.LinkedHashSet;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;

public final class StudioActivity extends Activity {
    private static final String HOST="beyond-pixal-studio.vercel.app";
    private static final String HOME="https://"+HOST+"/";
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private boolean multiple;
    private LinearLayout retry;
    private ProgressBar progress;
    private boolean failed;
    private String last=HOME;

    private boolean studio(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost())
                && (uri.getPort()==-1 || uri.getPort()==443) && uri.getUserInfo()==null;
    }
    private void external(Uri uri) {
        try { startActivity(new Intent(Intent.ACTION_VIEW,uri)); }
        catch (android.content.ActivityNotFoundException e) { Toast.makeText(this,"No browser available",Toast.LENGTH_LONG).show(); }
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root=new FrameLayout(this);
        if(Build.VERSION.SDK_INT>=35) root.setOnApplyWindowInsetsListener((v,i)->{
            Insets bars=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
            v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            return WindowInsets.CONSUMED;
        });
        web=new WebView(this);
        root.addView(web);
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        root.addView(progress,new FrameLayout.LayoutParams(-1,-2,Gravity.TOP));
        retry=new LinearLayout(this);
        retry.setOrientation(LinearLayout.VERTICAL);
        retry.setGravity(Gravity.CENTER);
        retry.setBackgroundColor(0xfff4f6fb);
        TextView title=new TextView(this);
        title.setText("Studio couldn’t load\nCheck your connection and try again.");
        title.setTextSize(18); title.setGravity(Gravity.CENTER); title.setPadding(28,24,28,32);
        retry.addView(title);
        Button button=new Button(this); button.setText("Try again");
        button.setOnClickListener(v->web.loadUrl(last));
        retry.addView(button);
        Button browser=new Button(this); browser.setText("Open in browser");
        browser.setOnClickListener(v->external(Uri.parse(HOME)));
        retry.addView(browser);
        root.addView(retry);
        retry.setVisibility(View.GONE);
        setContentView(root);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
                Uri uri=request.getUrl();
                if(studio(uri)){
                    if(request.isForMainFrame() && uri.getPath()!=null && uri.getPath().startsWith("/api/youtube/connect")){
                        external(Uri.parse(HOME+"settings#integrations")); return true;
                    }
                    return false;
                }
                if(request.isForMainFrame() && "https".equals(uri.getScheme())) external(uri);
                return true;
            }
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
                if(!studio(Uri.parse(url))){v.stopLoading();return;}
                last=url; failed=false;
                retry.setVisibility(View.GONE); progress.setVisibility(View.VISIBLE);
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){
                if(req.isForMainFrame()){failed=true;retry.setVisibility(View.VISIBLE);progress.setVisibility(View.GONE);}
            }
            @Override public void onPageFinished(WebView v,String url){
                progress.setVisibility(View.GONE);
                if(!failed) retry.setVisibility(View.GONE);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onProgressChanged(WebView v,int n){progress.setProgress(n);}
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> result,FileChooserParams params){
                if(v.getUrl()==null || !studio(Uri.parse(v.getUrl()))) return false;
                if(picker!=null) picker.onReceiveValue(null);
                picker=result;
                multiple=params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE;
                Intent choose=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                choose.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,multiple);
                try { startActivityForResult(choose,71); }
                catch(android.content.ActivityNotFoundException e){ picker.onReceiveValue(null); picker=null; }
                return true;
            }
        });
        web.loadUrl(HOME);
    }
    static Uri[] selectedFiles(Intent data, boolean many){
        if(data==null)return null;
        LinkedHashSet<Uri> files=new LinkedHashSet<>();
        ClipData items=data.getClipData();
        if(items!=null){
            if(items.getItemCount()>256)return null;
            for(int i=0;i<items.getItemCount();i++){
                Uri file=items.getItemAt(i).getUri();
                if(file==null || !"content".equals(file.getScheme()))return null;
                files.add(file);
                if(!many)break;
            }
        } else if(data.getData()!=null && "content".equals(data.getData().getScheme())){
            files.add(data.getData());
        }
        return files.isEmpty()?null:files.toArray(new Uri[0]);
    }
    @Override protected void onActivityResult(int id,int code,Intent data){
        super.onActivityResult(id,code,data);
        if(id==71 && picker!=null){
            ValueCallback<Uri[]> result=picker;
            picker=null;
            result.onReceiveValue(code==RESULT_OK?selectedFiles(data,multiple):null);
        }
    }
    @Override public void onBackPressed(){
        if(web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
    @Override protected void onPause(){web.onPause();CookieManager.getInstance().flush();super.onPause();}
    @Override protected void onResume(){super.onResume();web.onResume();}
    @Override protected void onDestroy(){if(picker!=null) picker.onReceiveValue(null); web.destroy();super.onDestroy();}
}