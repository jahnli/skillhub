package com.iflytek.skillhub.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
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

    private StandardEnvironment environment(Map<String, Object> values) {
        var environment = new StandardEnvironment();
        environment.getPropertySources().replace(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME,
                new SystemEnvironmentPropertySource(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME, values));
        return environment;
    }
}
