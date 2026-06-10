package com.gsml.lab;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.Executors;

public final class GsmlServer {
  private static final List<String> SCENARIOS = List.of(
      "earth-escape",
      "voyager-jupiter",
      "cassini-vej",
      "mars-insertion",
      "lunar-capture"
  );

  private final Path root;
  private final int port;

  private GsmlServer(Path root, int port) {
    this.root = root;
    this.port = port;
  }

  public static void main(String[] args) throws IOException {
    int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8787"));
    Path root = Path.of(System.getenv().getOrDefault("GSML_ROOT", ".")).toAbsolutePath().normalize();
    new GsmlServer(root, port).start();
  }

  private void start() throws IOException {
    HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
    server.createContext("/", this::handle);
    server.setExecutor(Executors.newFixedThreadPool(Math.max(2, Runtime.getRuntime().availableProcessors())));
    server.start();
    System.out.printf(Locale.ROOT, "GSML Java backend listening on http://127.0.0.1:%d%n", port);
  }

  private void handle(HttpExchange exchange) throws IOException {
    addCors(exchange.getResponseHeaders());
    if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
      send(exchange, 204, "", "text/plain");
      return;
    }

    String path = URLDecoder.decode(exchange.getRequestURI().getPath(), StandardCharsets.UTF_8);
    if ("/api/health".equals(path)) {
      send(exchange, 200, "{\"ok\":true,\"service\":\"gsml-java-backend\"}", "application/json");
      return;
    }
    if ("/api/scenarios".equals(path)) {
      send(exchange, 200, "{\"scenarios\":" + toJsonArray(SCENARIOS) + "}", "application/json");
      return;
    }
    if ("/api/export-schema".equals(path)) {
      send(exchange, 200,
          "{\"columns\":[\"time_s\",\"position_m\",\"velocity_mps\",\"acceleration_mps2\",\"specific_energy_j_kg\",\"delta_v_mps\",\"fuel_kg\"],\"formats\":[\"csv\",\"json\",\"excel\",\"matlab\",\"pdf\",\"latex\"]}",
          "application/json");
      return;
    }
    if ("/api/propagate".equals(path) && "POST".equalsIgnoreCase(exchange.getRequestMethod())) {
      String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
      String scenarioId = body.contains("voyager-jupiter") ? "voyager-jupiter" : "earth-escape";
      send(exchange, 202,
          "{\"accepted\":true,\"scenarioId\":\"" + scenarioId + "\",\"note\":\"Browser workers remain the reference propagation path; Java backend is ready for packaged orchestration.\"}",
          "application/json");
      return;
    }

    serveStatic(exchange, path);
  }

  private void serveStatic(HttpExchange exchange, String path) throws IOException {
    Path file;
    if ("/".equals(path)) {
      file = root.resolve("dist/index.html");
    } else if (path.startsWith("/assets/")) {
      file = root.resolve("dist").resolve(path.substring(1));
    } else if (path.startsWith("/GSML_User_Guide.")) {
      file = root.resolve("public").resolve(path.substring(1));
    } else {
      file = root.resolve("dist/index.html");
    }

    file = file.normalize();
    if (!file.startsWith(root) || !Files.exists(file) || Files.isDirectory(file)) {
      send(exchange, 404, "{\"error\":\"not found\"}", "application/json");
      return;
    }

    byte[] bytes = Files.readAllBytes(file);
    Headers headers = exchange.getResponseHeaders();
    headers.set("Content-Type", contentType(file));
    headers.set("Cache-Control", file.toString().contains("/assets/") ? "public, max-age=31536000" : "no-cache");
    if ("HEAD".equalsIgnoreCase(exchange.getRequestMethod())) {
      exchange.sendResponseHeaders(200, -1);
      exchange.close();
      return;
    }
    exchange.sendResponseHeaders(200, bytes.length);
    try (OutputStream stream = exchange.getResponseBody()) {
      stream.write(bytes);
    }
  }

  private static void addCors(Headers headers) {
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    headers.set("Access-Control-Allow-Headers", "content-type");
  }

  private static void send(HttpExchange exchange, int status, String payload, String contentType) throws IOException {
    byte[] bytes = payload.getBytes(StandardCharsets.UTF_8);
    exchange.getResponseHeaders().set("Content-Type", contentType);
    if ("HEAD".equalsIgnoreCase(exchange.getRequestMethod())) {
      exchange.sendResponseHeaders(status, -1);
      exchange.close();
      return;
    }
    exchange.sendResponseHeaders(status, bytes.length);
    try (OutputStream stream = exchange.getResponseBody()) {
      stream.write(bytes);
    }
  }

  private static String toJsonArray(List<String> values) {
    StringBuilder builder = new StringBuilder("[");
    for (int i = 0; i < values.size(); i += 1) {
      if (i > 0) builder.append(',');
      builder.append('"').append(values.get(i)).append('"');
    }
    return builder.append(']').toString();
  }

  private static String contentType(Path file) {
    String name = file.getFileName().toString().toLowerCase(Locale.ROOT);
    if (name.endsWith(".html")) return "text/html; charset=utf-8";
    if (name.endsWith(".js")) return "text/javascript; charset=utf-8";
    if (name.endsWith(".css")) return "text/css; charset=utf-8";
    if (name.endsWith(".pdf")) return "application/pdf";
    if (name.endsWith(".md")) return "text/markdown; charset=utf-8";
    if (name.endsWith(".json")) return "application/json";
    return "application/octet-stream";
  }
}
