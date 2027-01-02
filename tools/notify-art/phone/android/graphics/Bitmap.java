package android.graphics;

// (only for the preview on a computer: the few parts of android.graphics that NotoRow uses)
import java.awt.BasicStroke;
import java.awt.Font;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.Shape;
import java.awt.geom.*;
import java.awt.image.BufferedImage;

public final class Bitmap {
    public enum Config { ARGB_8888 }
    public final BufferedImage i;
    public Bitmap(BufferedImage i) { this.i = i; }
    public static Bitmap createBitmap(int w, int h, Config c) { return new Bitmap(new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB)); }
    public int getWidth() { return i.getWidth(); }
    public int getHeight() { return i.getHeight(); }
}
