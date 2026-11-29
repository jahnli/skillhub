package com.iflytek.skillhub.config;

import com.iflytek.skillhub.domain.namespace.PersonalNamespaceProvisioningProperties;
import java.io.IOException;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThat;

class PersonalNamespaceProvisioningConfigurationTest {

    @Test
    void applicationDefaultsDisablePersonalNamespaceProvisioning() throws IOException {
        contextRunner(null).run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context.getBean(PersonalNamespaceProvisioningProperties.class).isEnabled()).isFalse();
        });
    }

    @Test
    void deploymentCanExplicitlyEnablePersonalNamespaceProvisioning() throws IOException {
        contextRunner("true").run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context.getBean(PersonalNamespaceProvisioningProperties.class).isEnabled()).isTrue();
        });
    }

    @Test
    void deploymentCanExplicitlyDisablePersonalNamespaceProvisioning() throws IOException {
        contextRunner("false").run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context.getBean(PersonalNamespaceProvisioningProperties.class).isEnabled()).isFalse();
        });
    }

    private ApplicationContextRunner contextRunner(String enabled) throws IOException {
        // Isolate deployment overrides from the developer machine's environment.
        MockEnvironment environment = new MockEnvironment();
        if (enabled != null) {
            environment.setProperty("SKILLHUB_NAMESPACE_PERSONAL_PROVISIONING_ENABLED", enabled);
        }
        new YamlPropertySourceLoader().load("application", new ClassPathResource("application.yml"))
                .forEach(source -> environment.getPropertySources().addLast(source));
        return new ApplicationContextRunner()
                .withInitializer(context -> context.setEnvironment(environment))
                .withUserConfiguration(TestConfiguration.class);
    }

    @Configuration(proxyBeanMethods = false)
    @EnableConfigurationProperties(PersonalNamespaceProvisioningProperties.class)
    static class TestConfiguration {
    }
}
