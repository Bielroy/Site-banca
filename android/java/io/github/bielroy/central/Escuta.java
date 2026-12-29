package io.github.bielroy.central;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.drawable.Icon;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Escuta pelo nome com a tela apagada. Só liga pela mão da pessoa, com o app na tela (regra do Android), e sempre com a notificação à vista.
 * Nada de áudio é guardado, e só a frase dita depois do nome vai para a central. Tudo aqui roda na linha principal, menos a rede.
 */
public class Escuta extends Service implements RecognitionListener, TextToSpeech.OnInitListener {
  static final String PARAR = "parar";
  private static final int AVISO = 1, FIM = 2, PRAZO_VOZ = 17000; // a voz feita no próprio celular pode levar alguns segundos
  /** Está escutando agora? A tela do app pergunta aqui. */
  static volatile boolean viva;
  static volatile String situacao = "";

  private final Handler relogio = new Handler(Looper.getMainLooper());
  private final Runnable comecar = this::comecar, silencio = this::silencio, travou = this::travou, falouTudo = this::terminei, semSom = this::semSom;
  private final ExecutorService rede = Executors.newSingleThreadExecutor(), redeVoz = Executors.newSingleThreadExecutor();
  private final Toca toca = new Toca();
  private SharedPreferences prefs;
  private Conversa conversa;
  private SpeechRecognizer ouvido;
  private TextToSpeech voz;
  private ToneGenerator sinal;
  private PowerManager.WakeLock acordado;
  private AudioManager som;
  private String endereco, acesso, nome;
  /** Se a voz natural falhar, ficar quieta em vez de falar com a do celular. Quem decide é a pessoa, nos Ajustes da central. */
  private boolean soNatural;
  private String semVoz = "";
  private boolean noAparelho, ouvindo, ocupada, temVoz, baixou;
  private int falhas, semIdioma, parte, vez; // vez: cada fala tem um número; áudio que chega atrasado não toca
  private String fala;
  private String[] partes = new String[0];
  private long comecou;
  private boolean emprestado; // a tela da central está usando o microfone
  private final java.util.ArrayDeque<JSONObject> paraDizer = new java.util.ArrayDeque<>();
  private final ExecutorService linha = Executors.newSingleThreadExecutor();

  @Override public IBinder onBind(Intent i) { return null; }

  @Override public int onStartCommand(Intent i, int f, int id) {
    if (i == null || PARAR.equals(i.getAction())) { parar(null); return START_NOT_STICKY; }
    if (viva) { startForeground(AVISO, aviso(situacao)); return START_NOT_STICKY; } // cada pedido de início precisa desta resposta
    prefs = Guarda.prefs(this);
    nome = prefs.getString("nome", "Jarvis");
    try { startForeground(AVISO, aviso("Começando")); } // o tipo (microfone) está no manifesto
    catch (RuntimeException e) { parar("O Android não deixou ligar a escuta. Abra o app e tente de novo."); return START_NOT_STICKY; }
    viva = true;
    endereco = prefs.getString("endereco", "");
    acesso = Guarda.ler(this, Guarda.ACESSO);
    if (acesso == null) { parar("Falta autorizar. Abra o app."); return START_NOT_STICKY; }
    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) { parar("Falta liberar o microfone. Abra o app."); return START_NOT_STICKY; }
    conversa = new Conversa(nome, prefs.getInt("janela", 8) * 1000L);
    som = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
    try { sinal = new ToneGenerator(AudioManager.STREAM_MUSIC, 35); } catch (RuntimeException e) { sinal = null; }
    soNatural = prefs != null && prefs.getBoolean("soNatural", false);
    voz = new TextToSpeech(this, this);
    // Com a tela apagada o processador dorme, e a escuta junto. É isto que gasta bateria.
    acordado = ((PowerManager) getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "central:escuta");
    acordado.acquire();
    agendar(0);
    linha.execute(this::linhaDireta);
    return START_NOT_STICKY; // se o Android derrubar, não dá para voltar sozinha: ele só abre o microfone com o app na tela
  }

  /** motivo: null quando foi a pessoa; senão, fica num aviso comum, para ela não achar que ainda escuta. */
  private void parar(String motivo) {
    if (prefs == null) prefs = Guarda.prefs(this);
    if (motivo == null) prefs.edit().putBoolean("ligada", false).apply();
    viva = false;
    situacao = motivo == null ? "" : motivo;
    stopForeground(true);
    if (motivo != null) avisos().notify(FIM, base("A escuta parou").setContentText(motivo).setStyle(new Notification.BigTextStyle().bigText(motivo)).setAutoCancel(true).build());
    stopSelf();
  }

  @Override public void onDestroy() {
    viva = false;
    relogio.removeCallbacksAndMessages(null);
    soltar();
    vez++;
    toca.parar();
    if (voz != null) voz.shutdown();
    if (sinal != null) sinal.release();
    rede.shutdownNow();
    redeVoz.shutdownNow();
    linha.shutdownNow();
    if (acordado != null && acordado.isHeld()) acordado.release();
    acesso = null;
    super.onDestroy();
  }

  // ---------------------------------------------------------------- notificação
  private NotificationManager avisos() { return (NotificationManager) getSystemService(NOTIFICATION_SERVICE); }

  private Notification.Builder base(String titulo) {
    Intent abrir = new Intent(this, Principal.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    return Novo.aviso(this).setSmallIcon(android.R.drawable.ic_btn_speak_now).setContentTitle(titulo)
        .setContentIntent(PendingIntent.getActivity(this, 0, abrir, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
  }

  private Notification aviso(String texto) {
    PendingIntent parar = PendingIntent.getService(this, 1, new Intent(this, Escuta.class).setAction(PARAR), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    situacao = texto;
    return base("Microfone ligado").setContentText(texto).setOngoing(true).setShowWhen(false).setVisibility(Notification.VISIBILITY_PUBLIC) // nunca mostra o que foi dito
        .setDeleteIntent(parar) // arrastou a notificação (o Android 14 deixa): para também. Nunca escuta sem aviso
        .addAction(new Notification.Action.Builder(Icon.createWithResource(this, android.R.drawable.ic_media_pause), "Parar de escutar", parar).build()).build();
  }

  private void dizer(String texto) { if (viva && !texto.equals(situacao)) avisos().notify(AVISO, aviso(texto)); }
  private void apitar(int tom, int ms) { if (sinal != null) sinal.startTone(tom, ms); }

  // ---------------------------------------------------------------- ouvir
  private void agendar(long ms) { relogio.removeCallbacks(comecar); if (viva) relogio.postDelayed(comecar, ms); }

  private Intent pedidoDeFala() {
    return new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR").putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true).putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
  }

  private void comecar() {
    relogio.removeCallbacks(comecar);
    if (!viva || ouvindo || ocupada || emprestado) return;
    if (som.getMode() != AudioManager.MODE_NORMAL) { dizer("Esperando a ligação acabar"); agendar(5000); return; }
    if (ouvido == null) {
      noAparelho = Novo.temNoAparelho(this) && !prefs.getBoolean("semPortugues", false);
      if (!noAparelho && !prefs.getBoolean("fora", false)) { parar("Este celular não reconhece português sozinho. Abra o app para escolher outro jeito."); return; }
      ouvido = noAparelho ? Novo.noAparelho(this) : SpeechRecognizer.isRecognitionAvailable(this) ? SpeechRecognizer.createSpeechRecognizer(this) : null;
      if (ouvido == null) { parar("Não achei um reconhecimento de fala neste celular."); return; }
      ouvido.setRecognitionListener(this);
    }
    ouvindo = true;
    comecou = agora();
    relogio.postDelayed(travou, 60000);
    try { ouvido.startListening(pedidoDeFala()); } catch (RuntimeException e) { ouvindo = false; tropecar(); }
  }

  private void fechou() { ouvindo = false; relogio.removeCallbacks(travou); }
  private void soltar() { fechou(); if (ouvido != null) { try { ouvido.destroy(); } catch (RuntimeException e) { /* o serviço dele já caiu */ } ouvido = null; } }
  /** Espera cada vez mais, até 30 segundos, e começa com um reconhecimento novo. */
  private void tropecar() { soltar(); falhas = Math.min(falhas + 1, 7); if (falhas > 4) dizer("Sem conseguir ouvir. Tentando de novo"); agendar(Math.min(300L << falhas, 30000)); }
  private void travou() { if (ouvindo) tropecar(); }

  private static long agora() { return SystemClock.elapsedRealtime(); }
  private void marcarSilencio() { relogio.removeCallbacks(silencio); long f = conversa.falta(agora()); if (f >= 0) relogio.postDelayed(silencio, f + 20); }
  private void silencio() { if (ocupada || conversa.falta(agora()) != 0) return; conversa.fechar(); apitar(ToneGenerator.TONE_PROP_PROMPT, 120); esperar(); }
  private void esperar() { dizer(conversa.aberta(agora()) ? "Ouvindo você" : "Esperando \"" + nome + "\""); }

  @Override public void onReadyForSpeech(Bundle b) { if (ouvindo) esperar(); }
  @Override public void onPartialResults(Bundle b) { if (!ouvindo || primeira(b).isEmpty()) return; falhas = 0; conversa.falando(agora()); marcarSilencio(); }

  @Override public void onResults(Bundle b) {
    if (!ouvindo) return;
    fechou();
    falhas = semIdioma = 0;
    switch (conversa.ouviu(primeira(b), agora())) {
      case Conversa.CHAMOU: apitar(ToneGenerator.TONE_PROP_BEEP2, 200); break;
      case Conversa.FIM: apitar(ToneGenerator.TONE_PROP_PROMPT, 120); break;
      case Conversa.PEDIDO: pedir(conversa.pedido); return;
      default: break;
    }
    marcarSilencio();
    agendar(150);
  }

  @Override public void onError(int e) {
    if (!ouvindo) return;
    boolean curta = agora() - comecou < 700;
    fechou();
    if (e == 9) { parar("Falta liberar o microfone. Abra o app."); return; } // ERROR_INSUFFICIENT_PERMISSIONS
    if (noAparelho && (e == 12 || e == 13)) { idioma(e); return; } // ERROR_LANGUAGE_NOT_SUPPORTED, ERROR_LANGUAGE_UNAVAILABLE
    if ((e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) && !curta) { falhas = 0; agendar(150); return; } // só silêncio
    tropecar();
  }

  private void idioma(int e) {
    if (e == 13 && !baixou) { baixou = true; if (!Novo.baixarIdioma(ouvido, pedidoDeFala())) semIdioma = 99; }
    if (e == 12 || ++semIdioma > 15) {
      prefs.edit().putBoolean("semPortugues", true).apply();
      parar("O reconhecimento deste celular não tem português instalado. Abra o app para escolher outro jeito.");
      return;
    }
    dizer("Baixando o português do reconhecimento");
    agendar(60000);
  }

  @Override public void onBeginningOfSpeech() { }
  @Override public void onRmsChanged(float v) { }
  @Override public void onBufferReceived(byte[] b) { }
  @Override public void onEndOfSpeech() { }
  @Override public void onEvent(int t, Bundle b) { }

  private static String primeira(Bundle b) {
    ArrayList<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
    return l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0);
  }

  // ---------------------------------------------------------------- linha direta com a central
  /** Fica esperando a central: timer que acabou para dizer, e se a tela aberta precisa do microfone. Roda à parte. */
  private void linhaDireta() {
    long desde = 0;
    boolean mic = false;
    int erros = 0;
    while (viva && !Thread.currentThread().isInterrupted()) {
      String chave = acesso;
      if (chave == null) return;
      try {
        final JSONObject r = Central.pedir(endereco, "/api/escuta/avisos", new JSONObject().put("desde", desde).put("microfone", mic).put("voz", true), chave, 40000);
        if (!r.has("n")) throw new java.io.IOException("Central antiga.");
        desde = r.optLong("n");
        mic = r.optBoolean("microfone");
        erros = 0;
        final boolean usa = mic;
        relogio.post(() -> chegou(r, usa));
      } catch (Exception e) { // central antiga, desligada ou sem acesso: quem cuida do acesso é o pedido de voz
        if (mic) { mic = false; relogio.post(() -> emprestar(false)); }
        try { Thread.sleep(Math.min(60000L, 2000L << Math.min(erros++, 5))); } catch (InterruptedException x) { return; }
      }
    }
  }

  void chegou(JSONObject r, boolean usa) {
    if (!viva) return;
    emprestar(usa);
    JSONArray l = r.optJSONArray("avisos");
    if (l != null && l.length() > 0 && paraDizer.size() < 5) paraDizer.add(r);
    proximoAviso();
  }

  private void emprestar(boolean usa) {
    if (!viva || usa == emprestado) return;
    emprestado = usa;
    if (usa) { relogio.removeCallbacks(comecar); soltar(); dizer("O microfone está com a tela da central"); } else if (!ocupada) agendar(300);
  }

  private void proximoAviso() {
    if (ocupada || paraDizer.isEmpty()) return;
    JSONObject r = paraDizer.poll();
    ocupada = true; // fala com o microfone fechado
    soltar();
    apitar(ToneGenerator.TONE_PROP_BEEP2, 300);
    regraDaVoz(r);
    responder(juntar(lista(r.optJSONArray("avisos"))), null, false, r.optString("fala"), lista(r.optJSONArray("partes")));
  }

  // ---------------------------------------------------------------- pedir e responder
  private void pedir(final String frase) {
    ocupada = true; // até terminar de responder, o microfone fica fechado: ela não se escuta
    relogio.removeCallbacks(silencio);
    apitar(ToneGenerator.TONE_PROP_ACK, 120);
    dizer("Pensando");
    final String chave = acesso;
    rede.execute(() -> {
      String t, n = null, f = null;
      String[] l = new String[0];
      boolean caiu = false;
      try {
        JSONObject r = Central.pedir(endereco, "/api/escuta/pedir", new JSONObject().put("frase", frase).put("voz", true), chave, 90000);
        t = r.optString("texto"); n = r.optString("nome"); f = r.optString("fala"); l = lista(r.optJSONArray("partes")); final JSONObject regra = r; relogio.post(() -> regraDaVoz(regra)); // central antiga não manda "fala": segue com a voz do celular
      }
      catch (Central.SemAcesso e) { t = ""; caiu = true; }
      catch (Central.Recusou e) { t = e.getMessage(); } // o motivo de verdade, dito pela central
      catch (Exception e) { relogio.post(() -> semVoz = "A central não respondeu. Veja se ela está ligada."); t = "Não consegui falar com a central. Veja se ela está ligada."; }
      final String texto = t, novo = n, qual = f;
      final String[] pedacos = l;
      final boolean fora = caiu;
      relogio.post(() -> responder(texto, novo, fora, qual, pedacos));
    });
  }

  private void regraDaVoz(JSONObject r) { soNatural = r.optBoolean("semCelular"); semVoz = r.optString("semVoz"); prefs.edit().putBoolean("soNatural", soNatural).apply(); }

  private static String juntar(String[] l) { StringBuilder s = new StringBuilder(); for (String x : l) s.append(x).append(' '); return s.toString().trim(); }

  private static String[] lista(JSONArray a) {
    String[] l = new String[a == null ? 0 : Math.min(a.length(), 20)];
    for (int i = 0; i < l.length; i++) l[i] = a.optString(i);
    return l;
  }

  private void responder(String texto, String novo, boolean fora, String qual, String[] pedacos) {
    if (!viva) return;
    if (fora) { Guarda.apagar(this, Guarda.ACESSO); prefs.edit().putBoolean("ligada", false).apply(); parar("O acesso deste celular foi apagado ou venceu. Autorize de novo pelo app."); return; }
    if (novo != null && !novo.isEmpty() && !novo.equals(nome)) { nome = novo; prefs.edit().putString("nome", nome).apply(); conversa.usar(nome, prefs.getInt("janela", 8) * 1000L); }
    if (texto.isEmpty()) { terminei(); return; }
    dizer("Respondendo");
    fala = qual;
    partes = pedacos;
    parte = 0;
    if (fala != null && !fala.isEmpty() && partes.length > 0) buscarSom(); else peloCelular(texto);
  }

  /** A voz natural vem da central, um pedaço por vez. A chave dela nunca passa por aqui. */
  private void buscarSom() {
    final int minha = ++vez, qual = parte;
    final String f = fala, chave = acesso;
    relogio.removeCallbacks(falouTudo);
    relogio.postDelayed(semSom, PRAZO_VOZ);
    redeVoz.execute(() -> {
      byte[] b;
      try { b = Central.som(endereco, f, qual, chave, PRAZO_VOZ); } catch (Exception e) { b = null; }
      final byte[] som = b;
      relogio.post(() -> { if (viva && ocupada && minha == vez) { if (som == null || som.length == 0) semSom(); else tocar(som, minha); } });
    });
  }

  private void tocar(byte[] som, final int minha) {
    toca.tocar(som, ms -> { relogio.removeCallbacks(semSom); relogio.postDelayed(falouTudo, Math.max(ms, 1000) + 8000L); }, tocou -> {
      if (!viva || !ocupada || minha != vez) return;
      if (!tocou) { semSom(); return; }
      relogio.removeCallbacks(falouTudo);
      if (++parte < partes.length) buscarSom(); else terminei();
    });
  }

  /** Falhou, demorou ou a cota acabou: o celular fala o que falta. */
  private void semSom() {
    relogio.removeCallbacks(semSom);
    if (!viva || !ocupada) return;
    vez++;
    toca.parar();
    StringBuilder s = new StringBuilder();
    for (int i = parte; i < partes.length; i++) s.append(partes[i]).append(' ');
    peloCelular(s.toString().trim());
  }

  private void peloCelular(String texto) {
    if (soNatural) { // um sinal curto e o motivo no aviso; o texto da resposta não aparece na tela bloqueada
      apitar(ToneGenerator.TONE_PROP_NACK, 200);
      avisos().notify(FIM, base("Respondi, mas sem voz").setContentText(semVoz.isEmpty() ? "A voz natural falhou agora." : semVoz).setAutoCancel(true).build());
      terminei();
      return;
    }
    String t = texto.replaceAll("°C?", " graus").replace("kWh", "quilowatt-hora");
    if (t.length() > 1500) t = t.substring(0, 1500);
    if (!temVoz || t.isEmpty()) { terminei(); return; }
    relogio.removeCallbacks(falouTudo);
    relogio.postDelayed(falouTudo, 6000 + t.length() * 120L); // se a voz do celular não avisar que acabou
    if (voz.speak(t, TextToSpeech.QUEUE_FLUSH, null, "resposta") != TextToSpeech.SUCCESS) terminei();
  }

  private void terminei() {
    relogio.removeCallbacks(falouTudo);
    relogio.removeCallbacks(semSom);
    vez++;
    toca.parar();
    if (!viva || !ocupada) return;
    ocupada = false;
    if (voz != null) voz.stop();
    if (prefs.getBoolean("continuar", true)) conversa.abrir(agora() + 700); // a contagem começa com o microfone, não com a voz dela
    marcarSilencio();
    agendar(500);
    relogio.postDelayed(this::proximoAviso, 400);
  }

  @Override public void onInit(int st) {
    if (voz == null || st != TextToSpeech.SUCCESS) return;
    int l = voz.setLanguage(new Locale("pt", "BR"));
    temVoz = l != TextToSpeech.LANG_MISSING_DATA && l != TextToSpeech.LANG_NOT_SUPPORTED;
    voz.setOnUtteranceProgressListener(new UtteranceProgressListener() {
      @Override public void onStart(String id) { }
      @Override public void onDone(String id) { relogio.post(falouTudo); }
      @Override public void onError(String id) { relogio.post(falouTudo); }
    });
  }
}
