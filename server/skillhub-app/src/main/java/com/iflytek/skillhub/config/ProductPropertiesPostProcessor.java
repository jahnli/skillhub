package com.iflytek.skillhub.config;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.context.config.ConfigDataEnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.EnumerablePropertySource;
import org.springframework.core.env.MapPropertySource;

/** Expose aiasset.* to existing skillhub.* binders, conditions and placeholders. */
public class ProductPropertiesPostProcessor implements EnvironmentPostProcessor, Ordered {
    private static final String PREFIX = "aiasset.";

    @Override
    public int getOrder() {
        return ConfigDataEnvironmentPostProcessor.ORDER + 1;
    }

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        var sources = environment.getPropertySources();
        for (var source : sources.stream().toList()) {
            if (!(source instanceof EnumerablePropertySource<?> properties)) continue;
            Map<String, Object> aliases = new LinkedHashMap<>();
            for (String name : properties.getPropertyNames()) {
                if (name.startsWith(PREFIX)) {
                    aliases.put("skillhub." + name.substring(PREFIX.length()), properties.getProperty(name));
                }
            }
            if (!aliases.isEmpty()) {
                // Prefer the new prefix within this source, without overriding higher-priority sources.
                sources.addBefore(source.getName(), new MapPropertySource("aiasset:" + source.getName(), aliases));
            }
        }
    }
}
