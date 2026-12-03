package com.iflytek.skillhub.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.servers.Server;
import io.swagger.v3.oas.models.media.MapSchema;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/**
 * OpenAPI metadata configuration for generated API documentation.
 */
@Configuration
public class OpenApiConfig {

    // Springdoc infers Map<String, Object> as a map of objects, excluding strings and arrays.
    @Bean
    OpenApiCustomizer casdoorProfileSchema() {
        return api -> {
            var profile = api.getComponents().getSchemas().get("UserProfileResponse");
            if (profile != null) {
                profile.addProperty("casdoorProfile", new MapSchema().additionalProperties(true));
            }
        };
    }

    @Bean
    public OpenAPI skillhubOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("AI Asset API")
                        .description("Skills Registry Platform")
                        .version("0.1.0-beta.7"))
                .servers(List.of(
                        new Server().url("http://localhost:8080").description("Local development")
                ));
    }
}
