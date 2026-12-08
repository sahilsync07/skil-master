package com.skillifestyle.master;

import android.app.DownloadManager;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.List;

public class MainActivity extends BridgeActivity {

    public class AndroidPrintBridge {
        private final WebView webView;

        AndroidPrintBridge(WebView webView) {
            this.webView = webView;
        }

        @JavascriptInterface
        public void printDocument(final String jobName) {
            runOnUiThread(() -> {
                try {
                    PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    if (printManager != null && webView != null) {
                        String safeName = (jobName != null && !jobName.trim().isEmpty())
                                ? jobName.trim()
                                : "SKIL_Master_Statement";
                        PrintDocumentAdapter printAdapter = webView.createPrintDocumentAdapter(safeName);
                        printManager.print(safeName, printAdapter, new PrintAttributes.Builder().build());
                    }
                } catch (Exception e) {
                    Toast.makeText(getApplicationContext(), "Print error: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                }
            });
        }
    }

    public class AndroidPdfBridge {
        private String sanitizePdfFilename(String filename) {
            String base = (filename != null && !filename.trim().isEmpty()) ? filename.trim() : "SKIL_Document.pdf";
            base = base.replaceAll("[^a-zA-Z0-9._-]", "_");
            if (!base.toLowerCase().endsWith(".pdf")) {
                base = base + ".pdf";
            }
            return base;
        }

        private byte[] decodeBase64Pdf(String base64Data) {
            if (base64Data == null) return new byte[0];
            String clean = base64Data.trim();
            int commaIdx = clean.indexOf(',');
            if (commaIdx != -1 && clean.substring(0, commaIdx).contains("base64")) {
                clean = clean.substring(commaIdx + 1);
            }
            return Base64.decode(clean, Base64.DEFAULT);
        }

        @JavascriptInterface
        public void openPdf(final String url) {
            runOnUiThread(() -> {
                try {
                    if (url == null || url.trim().isEmpty()) return;
                    Intent intent = new Intent(Intent.ACTION_VIEW);
                    intent.setDataAndType(Uri.parse(url), "application/pdf");
                    intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    Intent chooser = Intent.createChooser(intent, "Open PDF with...");
                    chooser.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(chooser);
                } catch (Exception e) {
                    // Fallback to Google Drive Viewer in external browser
                    try {
                        String gDriveUrl = "https://docs.google.com/viewer?url=" + Uri.encode(url);
                        Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(gDriveUrl));
                        browserIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(browserIntent);
                    } catch (Exception ex) {
                        Toast.makeText(getApplicationContext(), "Unable to open PDF: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }

        @JavascriptInterface
        public void downloadPdf(final String url, final String filename) {
            runOnUiThread(() -> {
                try {
                    if (url == null || !(url.startsWith("http://") || url.startsWith("https://"))) {
                        Toast.makeText(getApplicationContext(), "Invalid PDF URL", Toast.LENGTH_SHORT).show();
                        return;
                    }
                    String safeName = sanitizePdfFilename(filename);
                    DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                    request.setMimeType("application/pdf");
                    String cookies = CookieManager.getInstance().getCookie(url);
                    if (cookies != null) {
                        request.addRequestHeader("cookie", cookies);
                    }
                    request.setDescription("Downloading PDF from SKIL Master...");
                    request.setTitle(safeName);
                    request.allowScanningByMediaScanner();
                    request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, safeName);

                    DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    if (dm != null) {
                        dm.enqueue(request);
                        Toast.makeText(getApplicationContext(), "Downloading " + safeName + "...", Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    Toast.makeText(getApplicationContext(), "Download error: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void sharePdfBase64(final String base64Data, final String filename, final String title, final String text) {
            new Thread(() -> {
                try {
                    byte[] pdfBytes = decodeBase64Pdf(base64Data);
                    if (pdfBytes.length == 0) {
                        runOnUiThread(() -> Toast.makeText(getApplicationContext(), "Unable to generate PDF data.", Toast.LENGTH_SHORT).show());
                        return;
                    }
                    String safeName = sanitizePdfFilename(filename);
                    File shareDir = new File(getCacheDir(), "shared_pdfs");
                    if (!shareDir.exists()) {
                        shareDir.mkdirs();
                    }
                    File pdfFile = new File(shareDir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(pdfFile)) {
                        fos.write(pdfBytes);
                        fos.flush();
                    }

                    Uri contentUri = FileProvider.getUriForFile(
                            MainActivity.this,
                            getPackageName() + ".fileprovider",
                            pdfFile
                    );

                    runOnUiThread(() -> {
                        try {
                            Intent shareIntent = new Intent(Intent.ACTION_SEND);
                            shareIntent.setType("application/pdf");
                            shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                            if (title != null && !title.trim().isEmpty()) {
                                shareIntent.putExtra(Intent.EXTRA_SUBJECT, title.trim());
                            }
                            if (text != null && !text.trim().isEmpty()) {
                                shareIntent.putExtra(Intent.EXTRA_TEXT, text.trim());
                            }
                            shareIntent.setClipData(ClipData.newRawUri("PDF Document", contentUri));
                            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                            Intent chooser = Intent.createChooser(shareIntent, "Share PDF via...");
                            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            List<ResolveInfo> resInfoList = getPackageManager().queryIntentActivities(shareIntent, PackageManager.MATCH_DEFAULT_ONLY);
                            for (ResolveInfo resolveInfo : resInfoList) {
                                grantUriPermission(resolveInfo.activityInfo.packageName, contentUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            }
                            startActivity(chooser);
                        } catch (Exception ex) {
                            Toast.makeText(getApplicationContext(), "Share error: " + ex.getMessage(), Toast.LENGTH_SHORT).show();
                        }
                    });
                } catch (Exception e) {
                    runOnUiThread(() -> Toast.makeText(getApplicationContext(), "Share PDF failed: " + e.getMessage(), Toast.LENGTH_SHORT).show());
                }
            }).start();
        }

        @JavascriptInterface
        public void savePdfBase64(final String base64Data, final String filename) {
            new Thread(() -> {
                try {
                    byte[] pdfBytes = decodeBase64Pdf(base64Data);
                    if (pdfBytes.length == 0) {
                        runOnUiThread(() -> Toast.makeText(getApplicationContext(), "Unable to generate PDF data.", Toast.LENGTH_SHORT).show());
                        return;
                    }
                    String safeName = sanitizePdfFilename(filename);

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues values = new ContentValues();
                        values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                        values.put(MediaStore.Downloads.MIME_TYPE, "application/pdf");
                        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                        ContentResolver resolver = getContentResolver();
                        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                        if (uri == null) {
                            throw new RuntimeException("Could not create Downloads file");
                        }
                        try (OutputStream os = resolver.openOutputStream(uri)) {
                            if (os == null) throw new RuntimeException("Could not open Downloads output stream");
                            os.write(pdfBytes);
                            os.flush();
                        }
                    } else {
                        File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                        if (!downloadsDir.exists()) downloadsDir.mkdirs();
                        File outFile = new File(downloadsDir, safeName);
                        try (FileOutputStream fos = new FileOutputStream(outFile)) {
                            fos.write(pdfBytes);
                            fos.flush();
                        }
                    }

                    runOnUiThread(() -> Toast.makeText(getApplicationContext(), "Saved to Downloads: " + safeName, Toast.LENGTH_LONG).show());
                } catch (Exception e) {
                    runOnUiThread(() -> Toast.makeText(getApplicationContext(), "Save PDF failed: " + e.getMessage(), Toast.LENGTH_SHORT).show());
                }
            }).start();
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        try {
            WebView webView = this.getBridge().getWebView();
            if (webView != null) {
                webView.addJavascriptInterface(new AndroidPrintBridge(webView), "AndroidPrint");
                webView.addJavascriptInterface(new AndroidPdfBridge(), "AndroidPdf");

                webView.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
                    try {
                        if (url == null || !(url.startsWith("http://") || url.startsWith("https://"))) {
                            Toast.makeText(getApplicationContext(), "Use Share / Download PDF button to export.", Toast.LENGTH_SHORT).show();
                            return;
                        }
                        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                        request.setMimeType(mimetype);
                        String cookies = CookieManager.getInstance().getCookie(url);
                        if (cookies != null) {
                            request.addRequestHeader("cookie", cookies);
                        }
                        if (userAgent != null) {
                            request.addRequestHeader("User-Agent", userAgent);
                        }
                        request.setDescription("Downloading file from SKIL Master...");
                        String filename = URLUtil.guessFileName(url, contentDisposition, mimetype);
                        request.setTitle(filename);
                        request.allowScanningByMediaScanner();
                        request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                        request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename);

                        DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                        if (dm != null) {
                            dm.enqueue(request);
                            Toast.makeText(getApplicationContext(), "Downloading " + filename + "...", Toast.LENGTH_SHORT).show();
                        }
                    } catch (Exception e) {
                        Toast.makeText(getApplicationContext(), "Download error: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                    }
                });
            }
        } catch (Exception ignored) {}
    }
}
