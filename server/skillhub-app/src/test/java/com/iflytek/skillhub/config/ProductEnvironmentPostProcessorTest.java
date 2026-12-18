package com.iflytek.skillhub.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.iflytek.skillhub.domain.security.ScanTaskProducer;
import com.iflytek.skillhub.service.SkillWebUrls;
import com.iflytek.skillhub.storage.S3StorageProperties;
import com.iflytek.skillhub.storage.StorageProperties;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.Banner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.env.SystemEnvironmentPropertySource;

class ProductEnvironmentPostProcessorTest {
    @Test
    void newPrefixWinsAndWorksWithPlaceholdersAndConfigurationBinding() {
        var environment = environment(Map.of("AI_ASSET_NOTIFICATION_EMAIL_FROM_NAME", "AI Asset Team",
                "SKILLHUB_NOTIFICATION_EMAIL_FROM_NAME", "Legacy Team"));
        new ProductEnvironmentPostProcessor().postProcessEnvironment(environment, null);
        assertThat(environment.resolveRequiredPlaceholders("${SKILLHUB_NOTIFICATION_EMAIL_FROM_NAME:default}"))
                .isEqualTo("AI Asset Team");
        assertThat(Binder.get(environment).bind("skillhub.notification.email.from-name", Bindable.of(String.class)).get())
                .isEqualTo("AI Asset Team");
    }

    @Test
    void existingInstallationsKeepTheirLegacyEnvironmentValues() {
        var environment = environment(Map.of("AI_ASSET_NOTIFICATION_EMAIL_FROM_NAME", "",
                "SKILLHUB_NOTIFICATION_EMAIL_FROM_NAME", "Existing Team"));
        new ProductEnvironmentPostProcessor().postProcessEnvironment(environment, null);
        assertThat(environment.getProperty("skillhub.notification.email.from-name")).isEqualTo("Existing Team");
    }

    @Test
    void additionalLocalPropertiesReachBindingsConditionsAndPlaceholders(@TempDir Path directory) throws IOException {
        var file = Files.writeString(directory.resolve(".env.local.properties"), """
                aiasset.storage.provider=s3
                skillhub.storage.provider=local
                aiasset.storage.s3.endpoint=https://internal.example.test
                aiasset.storage.s3.public-endpoint=https://cdn.example.test
                aiasset.storage.s3.bucket=demo
                aiasset.storage.s3.region=eu-west-1
                aiasset.storage.s3.access-key=test-access
                aiasset.storage.s3.secret-key=test-secret
                aiasset.storage.s3.force-path-style=false
                aiasset.storage.s3.disable-chunked-encoding=true
                aiasset.storage.s3.auto-create-bucket=true
                aiasset.storage.s3.max-connections=8
                skillhub.storage.s3.presign-expiry=PT3M
                aiasset.security.scanner.enabled=false
                aiasset.security.scanner.base-url=http://localhost:8181
                aiasset.security.scanner.mode=local
                aiasset.overview.feishu-app-id=demo-id
                aiasset.overview.feishu-app-secret=test-value
                aiasset.public.base-url=https://registry.example.test/assets
                """);
        var app = new SpringApplication(Bindings.class);
        app.setEnvironment(environment(Map.of()));
        app.setWebApplicationType(WebApplicationType.NONE);
        app.setBannerMode(Banner.Mode.OFF);
        app.setLogStartupInfo(false);
        try (var context = app.run("--spring.profiles.active=local",
                "--spring.config.additional-location=" + file.toUri(),
                "--skillhub.storage.s3.max-connections=16")) {
            assertThat(context.getBean(StorageProperties.class).getProvider()).isEqualTo("s3");
            var s3 = context.getBean(S3StorageProperties.class);
            assertThat(s3.getEndpoint()).isEqualTo("https://internal.example.test");
            assertThat(s3.getPublicEndpoint()).isEqualTo("https://cdn.example.test");
            assertThat(s3.getBucket()).isEqualTo("demo");
            assertThat(s3.getRegion()).isEqualTo("eu-west-1");
            assertThat(s3.getAccessKey()).isEqualTo("test-access");
            assertThat(s3.getSecretKey()).isEqualTo("test-secret");
            assertThat(s3.isForcePathStyle()).isFalse();
            assertThat(s3.isDisableChunkedEncoding()).isTrue();
            assertThat(s3.isAutoCreateBucket()).isTrue();
            assertThat(s3.getMaxConnections()).isEqualTo(16);
            assertThat(s3.getPresignExpiry()).hasMinutes(3);
            var scanner = context.getBean(SkillScannerProperties.class);
            assertThat(scanner.isEnabled()).isFalse();
            assertThat(scanner.getBaseUrl()).isEqualTo("http://localhost:8181");
            assertThat(scanner.getMode()).isEqualTo("local");
            assertThat(context.getBean(ScanTaskProducer.class)).isNotNull();
            assertThat(context.getBean(SkillWebUrls.class).detail("demo", "tool"))
                    .isEqualTo("https://registry.example.test/assets/space/demo/tool");
            var env = context.getEnvironment();
            assertThat(env.resolveRequiredPlaceholders("${skillhub.overview.feishu-app-id:}")).isEqualTo("demo-id");
            assertThat(env.resolveRequiredPlaceholders("${skillhub.overview.feishu-app-secret:}"))
                    .isEqualTo("test-value");
        }
    }

    // Load the same config data as the launcher, without auto-configuring external services.
    @EnableConfigurationProperties({StorageProperties.class, S3StorageProperties.class, SkillScannerProperties.class})
    @Import({SkillScannerConfig.class, SkillWebUrls.class})
    static class Bindings { }

    private StandardEnvironment environment(Map<String, Object> values) {
        var environment = new StandardEnvironment();
        environment.getPropertySources().replace(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME,
                new SystemEnvironmentPropertySource(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME, values));
        return environment;
    }
}
