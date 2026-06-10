# GSML Java Backend

The Java backend is dependency-free and uses the JDK built-in `HttpServer`.

## Requirements

- Java 17 or newer
- Built frontend in `dist/`
- Guide assets in `public/`

## Compile

```bash
javac -d backend-java/out backend-java/src/main/java/com/gsml/lab/GsmlServer.java
```

## Run

```bash
java -cp backend-java/out com.gsml.lab.GsmlServer
```

Optional environment variables:

- `PORT`: default `8787`
- `GSML_ROOT`: project root, default current directory

Endpoints:

- `GET /api/health`
- `GET /api/scenarios`
- `GET /api/export-schema`
- `POST /api/propagate`
- Static frontend from `dist/`
- Guide assets from `public/`
