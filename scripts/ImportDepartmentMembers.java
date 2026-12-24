import com.fasterxml.jackson.databind.ObjectMapper;
import com.iflytek.skillhub.auth.oauth.CasdoorRegistration;
import com.iflytek.skillhub.infra.jpa.JdbcNamespaceEntitlementRepository;
import com.iflytek.skillhub.service.DepartmentMembershipService;
import com.iflytek.skillhub.service.DepartmentMembershipService.Result;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.sql.DriverManager;
import java.util.Arrays;
import java.util.List;
import java.util.Properties;
import java.util.stream.Collectors;
import org.springframework.core.env.PropertiesPropertySource;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;

/** Offline entry point. Only aggregate counts go to stdout. */
class ImportDepartmentMembers {
    public static void main(String[] args) {
        try {
            if ((args.length != 3 && args.length != 4) || !("--preview".equals(args[2]) || "--apply".equals(args[2]))) {
                throw new IllegalArgumentException("Expected config, report and mode");
            }
            run(Path.of(args[0]), Path.of(args[1]), "--apply".equals(args[2]),
                    args.length == 4 ? Path.of(args[3]) : null);
        } catch (Exception failure) {
            // JDBC and filesystem exceptions can include sensitive values.
            System.err.println("Import failed: " + failure.getClass().getSimpleName());
            System.exit(1);
        }
    }

    private static void run(Path config, Path report, boolean apply, Path preview) throws IOException {
        var properties = new Properties();
        try (var input = Files.newBufferedReader(config)) {
            properties.load(input);
        }
        var env = new StandardEnvironment();
        env.getPropertySources().addFirst(new PropertiesPropertySource("import", properties));
        String provider = new CasdoorRegistration(env).id();
        String url = properties.getProperty("spring.datasource.url", "");
        if (!url.startsWith("jdbc:postgresql:")) throw new IllegalArgumentException("PostgreSQL required");
        DriverManager.setLoginTimeout(10);
        var dataSource = new DriverManagerDataSource(url, properties.getProperty("spring.datasource.username"),
                properties.getProperty("spring.datasource.password"));
        var jdbc = new NamedParameterJdbcTemplate(dataSource);
        var json = new ObjectMapper();
        var expected = preview == null ? null : Arrays.asList(json.readValue(preview.toFile(), Result[].class));
        var service = new DepartmentMembershipService(jdbc, new JdbcNamespaceEntitlementRepository(jdbc), json);
        var tx = new TransactionTemplate(new DataSourceTransactionManager(dataSource));
        tx.setReadOnly(!apply);
        tx.setTimeout(120);
        // Only publish a final report after a successful commit. A pending file is inconclusive.
        Path pending = report.resolveSibling(report.getFileName() + ".pending");
        var rows = tx.execute(status -> {
            jdbc.getJdbcTemplate().execute("SET LOCAL lock_timeout = '5s'");
            var results = service.backfill(provider, apply);
            if (expected != null && !expected.equals(asPreview(results))) {
                throw new IllegalStateException("Preview changed");
            }
            try {
                Files.writeString(pending, json.writerWithDefaultPrettyPrinter().writeValueAsString(results),
                        StandardOpenOption.CREATE_NEW);
            } catch (IOException error) {
                throw new UncheckedIOException(error);
            }
            return results;
        });
        try {
            Files.move(pending, report);
        } catch (IOException failure) {
            System.err.println("Transaction completed. Report remains in the .pending file.");
            throw failure;
        }
        System.out.println((apply ? "Committed " : "Preview ") + provider + " " +
                rows.stream().collect(Collectors.groupingBy(Result::outcome, Collectors.counting())));
    }

    private static List<Result> asPreview(List<Result> results) {
        return results.stream().map(row -> row.outcome() == DepartmentMembershipService.Outcome.ADDED
                ? new Result(row.userId(), row.displayName(), row.department(), row.slug(),
                        DepartmentMembershipService.Outcome.WOULD_ADD)
                : row).toList();
    }
}
