package studio.beyondpixal.mobile;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;
import java.util.Arrays;

// Compiled only into the disposable emulator fixture, never the downloadable APK.
final class PickerSmoke {
    static void run(WebView web) {
        Uri story=Uri.parse("content://fixture/story.md");
        Uri sheet=Uri.parse("content://fixture/main.png");
        Uri zip=Uri.parse("content://fixture/episode.zip");
        ClipData items=ClipData.newRawUri("story",story);
        items.addItem(new ClipData.Item(sheet));
        items.addItem(new ClipData.Item(sheet));
        Intent selected=new Intent();
        selected.setClipData(items);
        if(!Arrays.equals(StudioActivity.selectedFiles(selected,true),new Uri[]{story,sheet})
            || !Arrays.equals(StudioActivity.selectedFiles(selected,false),new Uri[]{story})
            || !Arrays.equals(StudioActivity.selectedFiles(new Intent().setData(zip),true),new Uri[]{zip})
            || StudioActivity.selectedFiles(null,true)!=null
            || StudioActivity.selectedFiles(new Intent().setData(Uri.parse("file:///test")),true)!=null)
            throw new AssertionError("Unexpected file result");
        web.loadDataWithBaseURL("https://beyond-pixal-studio.vercel.app/",
            "<meta name='viewport' content='width=device-width'><h1>Picker ready</h1><input style='width:100%;height:80px' type=file multiple>",
            "text/html","UTF-8",null);
    }
}
