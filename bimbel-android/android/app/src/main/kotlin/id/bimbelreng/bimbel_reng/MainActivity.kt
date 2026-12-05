package id.bimbelreng.bimbel_reng

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.concurrent.Executors

// Penampil materi: blokir tangkapan layar dan gambar halaman PDF dengan PdfRenderer bawaan.
class MainActivity : FlutterActivity() {
    // Satu utas: PdfRenderer tidak boleh dipakai bersamaan, dan UI tidak boleh tertahan
    private val worker = Executors.newSingleThreadExecutor()
    private var renderer: PdfRenderer? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "bimbel/secure_viewer").setMethodCallHandler { call, result ->
            when (call.method) {
                "secure" -> {
                    if (call.arguments as Boolean) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                    else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
                    result.success(null)
                }
                "pdfOpen" -> background(result) {
                    closePdf()
                    val descriptor = ParcelFileDescriptor.open(File(call.arguments as String), ParcelFileDescriptor.MODE_READ_ONLY)
                    PdfRenderer(descriptor).also { renderer = it }.pageCount
                }
                "pdfPage" -> background(result) { render(call.argument<Int>("index")!!, call.argument<Int>("width")!!) }
                "pdfClose" -> background(result) { closePdf(); null }
                else -> result.notImplemented()
            }
        }
    }

    private fun background(result: MethodChannel.Result, work: () -> Any?) {
        worker.execute {
            try {
                val value = work()
                runOnUiThread { result.success(value) }
            } catch (e: Exception) {
                runOnUiThread { result.error("pdf", e.message, null) }
            }
        }
    }

    private fun render(index: Int, width: Int): ByteArray {
        val page = renderer!!.openPage(index)
        try {
            val bitmap = Bitmap.createBitmap(width, width * page.height / page.width, Bitmap.Config.ARGB_8888)
            bitmap.eraseColor(Color.WHITE)
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            val output = ByteArrayOutputStream()
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, output)
            bitmap.recycle()
            return output.toByteArray()
        } finally {
            page.close()
        }
    }

    private fun closePdf() {
        renderer?.close()
        renderer = null
    }

    override fun onDestroy() {
        worker.execute { closePdf() }
        worker.shutdown()
        super.onDestroy()
    }
}
