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

public final class Paint {
    public static final int ANTI_ALIAS_FLAG = 1, SUBPIXEL_TEXT_FLAG = 128, FILTER_BITMAP_FLAG = 2;
    public enum Style { STROKE, FILL } public enum Cap { ROUND } public enum Join { ROUND } public enum Align { LEFT }
    int colour = 0xFF000000; float size = 12, line = 1; Typeface face; Shader shader; boolean stroke;
    public Paint(int flags) { }
    public void setStyle(Style s) { stroke = s == Style.STROKE; }
    public void setStrokeCap(Cap c) { }
    public void setStrokeJoin(Join j) { }
    public void setTextAlign(Align a) { }
    public void setTypeface(Typeface t) { face = t; }
    public void setTextSize(float s) { size = s; }
    public void setColor(int c) { colour = c; }
    public void setShader(Shader s) { shader = s; }
    public void setStrokeWidth(float w) { line = w; }
    public void clearShadowLayer() { }
    static final java.awt.font.FontRenderContext C = new java.awt.font.FontRenderContext(null, true, true);
    Font font() { return face.f.deriveFont(size); }
    public float measureText(String t) { return t.isEmpty() ? 0 : (float) font().getStringBounds(t, C).getWidth(); }
}
