package io.github.bielroy.central;

import android.net.Uri;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Fala com a central. Só https, ou http com a central deste mesmo celular (Termux). */
final class Central {
  /** A central disse que este acesso não vale mais. */
  static final class SemAcesso extends IOException { SemAcesso(String m) { super(m); } }

  static boolean vale(Uri u) {
    if (u == null || u.getHost() == null || u.getHost().isEmpty() || u.getUserInfo() != null) return false;
    return "https".equals(u.getScheme()) || ("http".equals(u.getScheme()) && "localhost".equals(u.getHost()));
  }

  static JSONObject pedir(String endereco, String rota, JSONObject corpo, String acesso, int prazo) throws IOException {
    if (!vale(Uri.parse(endereco))) throw new IOException("Endereço inválido.");
    HttpURLConnection c = (HttpURLConnection) new URL(endereco + rota).openConnection();
    try {
      c.setInstanceFollowRedirects(false); // o acesso não segue para outro endereço
      c.setConnectTimeout(8000);
      c.setReadTimeout(prazo);
      c.setRequestMethod("POST");
      c.setDoOutput(true);
      c.setRequestProperty("content-type", "application/json");
      if (acesso != null) c.setRequestProperty("authorization", "Bearer " + acesso);
      c.getOutputStream().write(corpo.toString().getBytes("UTF-8"));
      int st = c.getResponseCode();
      JSONObject r;
      try { r = new JSONObject(ler(st < 400 ? c.getInputStream() : c.getErrorStream())); } catch (org.json.JSONException x) { r = new JSONObject(); }
      if (st == 401) throw new SemAcesso(r.optString("erro", "Acesso apagado."));
      if (st != 200) throw new IOException(r.optString("erro", "A central não respondeu direito."));
      return r;
    } finally { c.disconnect(); }
  }

  private static String ler(InputStream e) throws IOException {
    if (e == null) return "";
    ByteArrayOutputStream s = new ByteArrayOutputStream();
    byte[] b = new byte[8192];
    for (int n; (n = e.read(b)) > 0 && s.size() < 262144; ) s.write(b, 0, n);
    return s.toString("UTF-8");
  }
}
