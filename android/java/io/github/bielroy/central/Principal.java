package io.github.bielroy.central;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;

/** Tela inicial: abre a central de casa no navegador (onde a digital funciona) ou a demonstração embutida. */
public class Principal extends Activity {
  private static final String DEMO = "demo.central";
  private WebView web;
  private SharedPreferences guardado;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    guardado = getSharedPreferences("central", MODE_PRIVATE);
    inicio();
  }

  private void inicio() {
    web = null;
    int p = Math.round(24 * getResources().getDisplayMetrics().density);
    LinearLayout c = new LinearLayout(this);
    c.setOrientation(LinearLayout.VERTICAL);
    c.setGravity(Gravity.CENTER);
    c.setPadding(p, p, p, p);
    c.setBackgroundColor(Color.rgb(11, 11, 12));

    TextView t = new TextView(this);
    t.setText("Central da casa");
    t.setTextSize(28);
    t.setTextColor(Color.WHITE);
    t.setGravity(Gravity.CENTER);
    t.setPadding(0, 0, 0, p);
    c.addView(t);

    final String endereco = guardado.getString("endereco", "");
    botao(c, endereco.isEmpty() ? "Conectar à minha casa" : "Abrir minha casa", new View.OnClickListener() {
      public void onClick(View v) { if (endereco.isEmpty()) perguntar(); else abrir(endereco); }
    });
    botao(c, "Ver demonstração", new View.OnClickListener() {
      public void onClick(View v) { demonstracao(); }
    });
    if (!endereco.isEmpty()) botao(c, "Trocar endereço", new View.OnClickListener() {
      public void onClick(View v) { perguntar(); }
    });
    setContentView(c);
  }

  private void botao(LinearLayout c, String texto, View.OnClickListener acao) {
    Button bt = new Button(this);
    bt.setText(texto);
    bt.setAllCaps(false);
    bt.setOnClickListener(acao);
    c.addView(bt, new LinearLayout.LayoutParams(-1, -2));
  }

  private void perguntar() {
    final EditText e = new EditText(this);
    e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
    e.setHint("https://notebook.nome.ts.net");
    e.setText(guardado.getString("endereco", ""));
    new AlertDialog.Builder(this)
        .setTitle("Endereço da central")
        .setMessage("Para o primeiro acesso, cole o link de convite inteiro.")
        .setView(e)
        .setPositiveButton("Abrir", (d, q) -> {
          String s = e.getText().toString().trim();
          if (!s.isEmpty() && !s.contains("://")) s = (s.startsWith("localhost") ? "http://" : "https://") + s;
          Uri u = Uri.parse(s);
          // http só vale para a central rodando neste mesmo celular (Termux).
          boolean aqui = "http".equals(u.getScheme()) && "localhost".equals(u.getHost());
          if (!aqui && (!"https".equals(u.getScheme()) || u.getHost() == null || u.getHost().isEmpty())) {
            Toast.makeText(this, "Use um endereço que comece com https://", Toast.LENGTH_LONG).show();
            return;
          }
          // Guarda só o endereço base: o código do convite vale uma vez e não fica salvo.
          guardado.edit().putString("endereco", u.getScheme() + "://" + u.getEncodedAuthority()).apply();
          inicio();
          abrir(s);
        })
        .setNegativeButton("Cancelar", null)
        .show();
  }

  private void abrir(String endereco) {
    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(endereco));
    Bundle aba = new Bundle();
    aba.putBinder("android.support.customtabs.extra.SESSION", null);
    i.putExtras(aba);
    try { startActivity(i); }
    catch (RuntimeException x) { Toast.makeText(this, "Instale o Chrome para abrir a central.", Toast.LENGTH_LONG).show(); }
  }

  private void demonstracao() {
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        String c = r.getUrl().getPath();
        if (DEMO.equals(r.getUrl().getHost()) && c != null && !c.contains("..")) {
          if (c.equals("/")) c = "/index.html";
          String tipo = c.endsWith(".js") ? "text/javascript" : c.endsWith(".css") ? "text/css"
              : c.endsWith(".svg") ? "image/svg+xml" : "text/html";
          try { return new WebResourceResponse(tipo, "utf-8", getAssets().open("demo" + c)); }
          catch (IOException x) { /* cai no vazio abaixo */ }
        }
        return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
        return !DEMO.equals(Uri.parse(url).getHost());
      }
    });
    setContentView(web);
    web.loadUrl("https://" + DEMO + "/index.html");
  }

  @Override public void onBackPressed() {
    if (web != null) { web.destroy(); inicio(); } else super.onBackPressed();
  }
}
