import com.readict.library.domain.EpubLimits;
import com.readict.library.infrastructure.epub.*;
import tools.jackson.databind.ObjectMapper;
import java.nio.file.*;
import java.security.*;
import java.time.Instant;
import java.util.*;

/** Calls unchanged production sources, compiled into the lab's ignored build directory. */
public class CorpusExport {
    public static void main(String[] args) throws Exception {
        Path input = Path.of(args[0]), output = Path.of(args[1]);
        Files.createDirectories(output);
        ObjectMapper json = new ObjectMapper();
        List<Map<String,Object>> results = new ArrayList<>();
        try (var paths = Files.walk(input)) {
            for (Path file : paths.filter(p -> p.toString().toLowerCase(Locale.ROOT).endsWith(".epub")).sorted().toList()) {
                String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(Files.readAllBytes(file)));
                Map<String,Object> row = new LinkedHashMap<>();
                row.put("bookId", hash.substring(0,16)); row.put("sha256", hash);
                row.put("file", input.relativize(file).toString()); row.put("bytes", Files.size(file));
                try {
                    var built = new EpubPipeline(EpubLimits.defaults(), json).build(file, output.resolve(hash.substring(0,16)), hash, Instant.now().plusSeconds(60));
                    row.put("status", "OK"); row.put("title", built.title()); row.put("totalUtf16", built.totalUtf16());
                } catch (Exception ex) {
                    row.put("status", "FAILED"); row.put("reason", ex instanceof ImportFailure f ? f.code() : ex.getClass().getSimpleName());
                    row.put("message", ex.getMessage());
                }
                results.add(row);
            }
        }
        Files.write(output.resolve("books.json"), json.writeValueAsBytes(results));
    }
}
