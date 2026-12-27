package io.github.bielroy.central;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.provider.Settings;
import android.speech.SpeechRecognizer;
import android.text.InputType;
import android.util.Base64;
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
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;

/** Tela inicial: abre a central de casa no navegador (onde a digital funciona), a escuta em segundo plano ou a demonstração embutida. */
public class Principal extends Activity {
  private static final String DEMO = "demo.central";
  private WebView web;
  private static final int MICROFONE = 1;
  private SharedPreferences guardado;
  private TextView situacao; // só existe na tela da escuta
  private boolean naFrente;
  private final Handler relogio = new Handler();
  private final Runnable olhar = this::olhar;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    guardado = Guarda.prefs(this);
    inicio();
    if (b == null) voltou(getIntent());
  }

  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); voltou(i); }

  @Override protected void onResume() {
    super.onResume();
    naFrente = true;
    // A pessoa deixou ligada e o Android derrubou, ou o celular reiniciou: com o app na tela, dá para voltar.
    if (guardado.getBoolean("ligada", false) && !Escuta.viva && prontaParaEscutar()) { iniciarEscuta(); Toast.makeText(this, "Voltei a escutar.", Toast.LENGTH_SHORT).show(); }
    olhar();
  }

  @Override protected void onPause() { naFrente = false; relogio.removeCallbacks(olhar); super.onPause(); }

  private int margem() { return Math.round(24 * getResources().getDisplayMetrics().density); }

  private LinearLayout coluna() {
    int p = margem();
    LinearLayout c = new LinearLayout(this);
    c.setOrientation(LinearLayout.VERTICAL);
    c.setGravity(Gravity.CENTER);
    c.setPadding(p, p, p, p);
    c.setBackgroundColor(Color.rgb(11, 11, 12));
    return c;
  }

  private TextView texto(LinearLayout c, String s, int tamanho, int cor, int abaixo) {
    TextView t = new TextView(this);
    t.setText(s);
    t.setTextSize(tamanho);
    t.setTextColor(cor);
    t.setPadding(0, 0, 0, abaixo);
    c.addView(t, new LinearLayout.LayoutParams(-1, -2));
    return t;
  }

  private void inicio() {
    web = null;
    situacao = null;
    LinearLayout c = coluna();
    texto(c, "Central da casa", 28, Color.WHITE, margem()).setGravity(Gravity.CENTER);

    final String endereco = guardado.getString("endereco", "");
    botao(c, endereco.isEmpty() ? "Conectar à minha casa" : "Abrir minha casa", new View.OnClickListener() {
      public void onClick(View v) { if (endereco.isEmpty()) perguntar(); else abrir(endereco); }
    });
    if (!endereco.isEmpty()) botao(c, "Escutar em segundo plano", new View.OnClickListener() {
      public void onClick(View v) { telaDaEscuta(); }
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
          if (!Central.vale(u)) {
            Toast.makeText(this, "Use um endereço que comece com https://", Toast.LENGTH_LONG).show();
            return;
          }
          // Guarda só o endereço base: o código do convite vale uma vez e não fica salvo.
          String novo = u.getScheme() + "://" + u.getEncodedAuthority();
          if (!novo.equals(guardado.getString("endereco", ""))) apagarAcesso(); // o acesso da escuta é daquela central, não desta
          guardado.edit().putString("endereco", novo).apply();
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

  // ---------------------------------------------------------------- escuta em segundo plano
  private void telaDaEscuta() {
    web = null;
    LinearLayout c = coluna();
    int m = margem(), claro = Color.rgb(200, 198, 194);
    String nome = guardado.getString("nome", "Jarvis");
    texto(c, "Escutar em segundo plano", 24, Color.WHITE, m / 2);
    situacao = texto(c, "", 16, Color.rgb(255, 138, 104), m / 2);
    texto(c, "Chame \"" + nome + "\" com a tela apagada ou em outro app. Depois da resposta, continue falando sem repetir o nome. O silêncio, ou \"obrigado\", encerra.", 16, claro, m / 2);
    texto(c, "\u2022 O microfone fica aberto o tempo todo, com uma notificação. Para parar: o botão dela, ou arraste para o lado.\n"
        + "\u2022 Quem falar perto do celular também consegue pedir, e a resposta sai em voz alta, mesmo com a tela bloqueada.\n"
        + "\u2022 Nenhum áudio é guardado. Só o que vier depois do nome vai para a sua central.\n"
        + "\u2022 Gasta bateria. Prefira deixar na tomada.\n"
        + "\u2022 Se o celular reiniciar ou o Android encerrar o app, abra este app para ela voltar.\n"
        + "\u2022 Use só uma escuta por vez: desligue a da tela da central.", 15, claro, m);
    final boolean viva = Escuta.viva;
    botao(c, viva ? "Parar de escutar" : "Começar a escutar", new View.OnClickListener() {
      public void onClick(View v) { if (Escuta.viva) pararEscuta(); else comecarEscuta(); }
    });
    botao(c, "Silêncio que encerra: " + guardado.getInt("janela", 8) + " segundos", new View.OnClickListener() {
      public void onClick(View v) { escolherSilencio(); }
    });
    botao(c, "Ajustes do celular: bateria e permissões", new View.OnClickListener() {
      public void onClick(View v) { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
    });
    if (guardado.contains("cofre." + Guarda.ACESSO)) botao(c, "Apagar o acesso deste celular", new View.OnClickListener() {
      public void onClick(View v) { apagarAcesso(); telaDaEscuta(); }
    });
    botao(c, "Voltar", new View.OnClickListener() { public void onClick(View v) { inicio(); } });
    ScrollView s = new ScrollView(this);
    s.setFillViewport(true);
    s.setFitsSystemWindows(true);
    s.setBackgroundColor(Color.rgb(11, 11, 12));
    s.addView(c);
    setContentView(s);
    olhar();
  }

  /** Mantém a situação em dia enquanto a tela da escuta está aberta. */
  private void olhar() {
    relogio.removeCallbacks(olhar);
    if (situacao == null || !naFrente) return;
    String t = Escuta.viva ? "Ligada. " + Escuta.situacao : Escuta.situacao.isEmpty() ? "Desligada" : Escuta.situacao;
    if (!t.contentEquals(situacao.getText())) situacao.setText(t);
    relogio.postDelayed(olhar, 1000);
  }

  private void escolherSilencio() {
    final int[] v = {5, 8, 12, 20};
    new AlertDialog.Builder(this).setTitle("Quanto silêncio encerra a conversa").setItems(new String[] {"5 segundos", "8 segundos", "12 segundos", "20 segundos"}, (d, i) -> {
      guardado.edit().putInt("janela", v[i]).apply();
      if (Escuta.viva) Toast.makeText(this, "Vale na próxima vez que você ligar a escuta.", Toast.LENGTH_LONG).show();
      telaDaEscuta();
    }).show();
  }

  private boolean tem(String permissao) { return checkSelfPermission(permissao) == PackageManager.PERMISSION_GRANTED; }
  private boolean permitida() { return tem(Manifest.permission.RECORD_AUDIO) && (Build.VERSION.SDK_INT < 33 || tem(Novo.NOTIFICAR)); }
  private boolean prontaParaEscutar() { return permitida() && guardado.contains("cofre." + Guarda.ACESSO); }

  /** Cada passo que falta chama este de novo quando termina: permissões, reconhecimento, autorização, ligar. */
  private void comecarEscuta() {
    if (!permitida()) {
      List<String> l = new ArrayList<>();
      l.add(Manifest.permission.RECORD_AUDIO);
      if (Build.VERSION.SDK_INT >= 33) l.add(Novo.NOTIFICAR); // sem a notificação à vista, não escuta
      requestPermissions(l.toArray(new String[0]), MICROFONE);
      return;
    }
    boolean aqui = Novo.temNoAparelho(this) && !guardado.getBoolean("semPortugues", false);
    if (!aqui && !SpeechRecognizer.isRecognitionAvailable(this)) { avisar("Este celular não tem reconhecimento de fala. Instale ou ative o app Google."); return; }
    if (!aqui && !guardado.getBoolean("fora", false)) {
      new AlertDialog.Builder(this).setTitle("A voz pode sair do celular")
          .setMessage("Este celular não reconhece português sozinho. O reconhecimento comum pode mandar o que o microfone ouve para a empresa dele, em geral o Google, enquanto a escuta estiver ligada. Isso inclui conversas que não são com a central.")
          .setPositiveButton("Aceito", (d, q) -> { guardado.edit().putBoolean("fora", true).apply(); comecarEscuta(); })
          .setNegativeButton("Não quero", null).show();
      return;
    }
    if (Guarda.ler(this, Guarda.ACESSO) == null) { autorizar(); return; }
    iniciarEscuta();
  }

  private void iniciarEscuta() {
    guardado.edit().putBoolean("ligada", true).apply();
    try { Novo.iniciar(this, new Intent(this, Escuta.class)); } catch (RuntimeException e) { avisar("O Android não deixou ligar a escuta agora."); return; }
    if (situacao != null) relogio.postDelayed(() -> { if (situacao != null && naFrente) telaDaEscuta(); }, 600);
  }

  private void pararEscuta() {
    guardado.edit().putBoolean("ligada", false).apply();
    if (Escuta.viva) startService(new Intent(this, Escuta.class).setAction(Escuta.PARAR));
    if (situacao != null) relogio.postDelayed(() -> { if (situacao != null && naFrente) telaDaEscuta(); }, 400);
  }

  @Override public void onRequestPermissionsResult(int pedido, String[] quais, int[] respostas) {
    if (pedido != MICROFONE || respostas.length == 0) return;
    if (permitida()) comecarEscuta();
    else avisar("Sem o microfone e a notificação, a escuta não liga. Se o Android não perguntar de novo, libere em Ajustes do celular.");
  }

  private void avisar(String t) { new AlertDialog.Builder(this).setMessage(t).setPositiveButton("Entendi", null).show(); }

  private static String b64(byte[] b) { return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING); }

  /** Abre a central no navegador para a pessoa aprovar com a digital. Vai só o desafio; o segredo fica aqui, cifrado. */
  private void autorizar() {
    try {
      byte[] b = new byte[32];
      new SecureRandom().nextBytes(b);
      String segredo = b64(b);
      Guarda.por(this, Guarda.SEGREDO, segredo);
      abrir(guardado.getString("endereco", "") + "/#escuta=" + b64(MessageDigest.getInstance("SHA-256").digest(segredo.getBytes("UTF-8"))));
    } catch (Exception e) { avisar("Não consegui usar o cofre deste celular."); }
  }

  /** Voltou do navegador com o código: troca por um acesso e guarda cifrado. */
  private void voltou(Intent i) {
    Uri u = i == null ? null : i.getData();
    if (u == null || !"centraldacasa".equals(u.getScheme()) || !"escuta".equals(u.getHost())) return;
    setIntent(new Intent());
    final String codigo = u.getQueryParameter("codigo"), segredo = Guarda.ler(this, Guarda.SEGREDO), endereco = guardado.getString("endereco", "");
    Guarda.apagar(this, Guarda.SEGREDO); // vale uma vez
    if (codigo == null || segredo == null) return; // ninguém pediu isto aqui
    telaDaEscuta();
    situacao.setText("Terminando de autorizar");
    new Thread(() -> {
      String erro = null;
      try {
        JSONObject r = Central.pedir(endereco, "/api/escuta/trocar", new JSONObject().put("codigo", codigo).put("verificador", segredo).put("aparelho", Build.MODEL), null, 15000);
        Guarda.por(this, Guarda.ACESSO, r.getString("token"));
        guardado.edit().putString("nome", r.optString("nome", "Jarvis")).putBoolean("ligada", true).apply();
      } catch (IOException e) { erro = e instanceof Central.SemAcesso ? e.getMessage() : "Não consegui falar com a central. Tente de novo."; }
      catch (Exception e) { erro = "Não consegui guardar o acesso neste celular."; }
      final String f = erro;
      runOnUiThread(() -> {
        if (isFinishing()) return;
        telaDaEscuta();
        if (f != null) avisar(f); else if (naFrente) comecarEscuta(); // fora da tela, o onResume liga
      });
    }).start();
  }

  /** Para, esquece aqui e apaga na central. Sem rede, o que sobrar lá se apaga em Ajustes ou vence sozinho. */
  private void apagarAcesso() {
    if (Escuta.viva) pararEscuta();
    final String acesso = Guarda.ler(this, Guarda.ACESSO), endereco = guardado.getString("endereco", "");
    Guarda.apagar(this, Guarda.ACESSO);
    guardado.edit().putBoolean("ligada", false).apply();
    if (acesso == null) return;
    new Thread(() -> {
      try { Central.pedir(endereco, "/api/escuta/sair", new JSONObject(), acesso, 8000); }
      catch (Central.SemAcesso e) { /* já não valia */ }
      catch (IOException e) { runOnUiThread(() -> { if (!isFinishing()) avisar("Apaguei aqui, mas a central não respondeu. Em Ajustes, na central, apague também o acesso deste celular."); }); }
    }).start();
  }

  private void demonstracao() {
    situacao = null;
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
    if (web != null) { web.destroy(); inicio(); } else if (situacao != null) inicio(); else super.onBackPressed();
  }
}
