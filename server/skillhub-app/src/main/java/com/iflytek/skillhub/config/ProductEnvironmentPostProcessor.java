package com.iflytek.skillhub.config;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.EnumerablePropertySource;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.env.SystemEnvironmentPropertySource;

/** Accept AI_ASSET_* without changing persisted configuration or legacy property bindings. */
public class ProductEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {
    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        var sources = environment.getPropertySources();
        var source = sources.get(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME);
        if (!(source instanceof EnumerablePropertySource<?> enumerable)) return;
        Map<String, Object> aliases = new LinkedHashMap<>();
        for (String name : enumerable.getPropertyNames()) {
            Object value = source.getProperty(name);
            if (name.startsWith("AI_ASSET_") && value instanceof String text && !text.isEmpty()) {
                aliases.put("SKILLHUB_" + name.substring("AI_ASSET_".length()), value);
            }
        }
        if (!aliases.isEmpty()) {
            sources.addBefore(source.getName(), new SystemEnvironmentPropertySource("aiAssetEnvironmentAliases", aliases));
        }
    }

    @Override
    public int getOrder() {
        // Run before ConfigData so aliases also participate in application.yml placeholders.
        return Ordered.HIGHEST_PRECEDENCE + 5;
    }
}
