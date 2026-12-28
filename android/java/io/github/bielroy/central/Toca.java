package io.github.bielroy.central;

import android.media.AudioAttributes;
import android.media.MediaDataSource;
import android.media.MediaPlayer;

/** Toca um áudio que está na memória, sem gravar arquivo. */
final class Toca {
  private MediaPlayer tocador;

  /** Avisa uma vez só: tocou até o fim, ou não deu. */
  interface Fim { void acabou(boolean tocou); }
  interface Comeco { void comecou(int ms); }

  void tocar(final byte[] som, final Comeco comeco, final Fim fim) {
    parar();
    final MediaPlayer m = new MediaPlayer();
    tocador = m;
    try {
      m.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
      m.setDataSource(new Memoria(som));
      m.setOnPreparedListener(x -> { if (tocador != m) return; m.start(); comeco.comecou(m.getDuration()); });
      m.setOnCompletionListener(x -> { if (tocador != m) return; parar(); fim.acabou(true); });
      m.setOnErrorListener((x, a, b) -> { if (tocador == m) { parar(); fim.acabou(false); } return true; });
      m.prepareAsync();
    } catch (Exception e) { parar(); fim.acabou(false); }
  }

  void parar() { MediaPlayer m = tocador; tocador = null; if (m != null) m.release(); }

  private static final class Memoria extends MediaDataSource {
    private final byte[] b;
    Memoria(byte[] b) { this.b = b; }
    @Override public int readAt(long de, byte[] para, int em, int n) {
      if (de >= b.length) return -1;
      int k = (int) Math.min(n, b.length - de);
      System.arraycopy(b, (int) de, para, em, k);
      return k;
    }
    @Override public long getSize() { return b.length; }
    @Override public void close() { }
  }
}
