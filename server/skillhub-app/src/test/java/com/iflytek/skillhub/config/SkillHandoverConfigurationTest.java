package com.iflytek.skillhub.config;

import com.iflytek.skillhub.auth.local.LocalCredentialRepository;
import com.iflytek.skillhub.auth.rbac.PlatformPrincipal;
import com.iflytek.skillhub.auth.settings.LocalAuthSettings;
import com.iflytek.skillhub.auth.settings.LocalAuthSettingsService;
import com.iflytek.skillhub.controller.portal.SkillHandoverController;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.domain.skill.conversion.SkillOwnershipConversionService;
import com.iflytek.skillhub.domain.skill.handover.SkillHandoverService;
import com.iflytek.skillhub.dto.ApiResponseFactory;
import com.iflytek.skillhub.repository.HandoverRequestQueryRepository;
import com.iflytek.skillhub.service.AuthMeResponseAssembler;
import com.iflytek.skillhub.task.SkillOwnershipConversionTask;
import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.env.SystemEnvironmentPropertySource;
import org.springframework.core.io.ClassPathResource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class SkillHandoverConfigurationTest {
    private final PlatformPrincipal owner = new PlatformPrincipal("owner", "Owner", null, null, "local", Set.of());

    @Test
    void enablesTheUserMenuAndBothServicesByDefault() throws IOException {
        context(Map.of()).run(ctx -> {
            assertThat(ctx.getBean(AuthMeResponseAssembler.class).from(owner).skillHandoverEnabled()).isTrue();
            ctx.getBean(SkillHandoverController.class).capabilities(1L, owner);
            verify(ctx.getBean(SkillHandoverService.class)).eligibleKinds(1L, owner.userId());
            ctx.getBean(SkillOwnershipConversionTask.class).convertPending();
            verify(ctx.getBean(SkillOwnershipConversionService.class)).convertBatch(50);
        });
    }

    @Test
    void disablingHandoverHidesTheMenuAndLeavesConversionEnabled() throws IOException {
        context(Map.of("SKILLHUB_HANDOVER_ENABLED", "false")).run(ctx -> {
            assertThat(ctx.getBean(AuthMeResponseAssembler.class).from(owner).skillHandoverEnabled()).isFalse();
            assertThatThrownBy(() -> ctx.getBean(SkillHandoverController.class).capabilities(1L, owner))
                    .isInstanceOf(DomainNotFoundException.class);
            ctx.getBean(SkillOwnershipConversionTask.class).convertPending();
            verify(ctx.getBean(SkillOwnershipConversionService.class)).convertBatch(50);
        });
    }

    @Test
    void disablingConversionLeavesHandoverEnabled() throws IOException {
        context(Map.of("SKILLHUB_OWNERSHIP_CONVERSION_ENABLED", "false")).run(ctx -> {
            assertThat(ctx.getBean(AuthMeResponseAssembler.class).from(owner).skillHandoverEnabled()).isTrue();
            ctx.getBean(SkillOwnershipConversionTask.class).convertPending();
            verifyNoInteractions(ctx.getBean(SkillOwnershipConversionService.class));
        });
    }

    private ApplicationContextRunner context(Map<String, Object> variables) throws IOException {
        var yaml = new YamlPropertySourceLoader().load("application", new ClassPathResource("application.yml"));
        var settings = mock(LocalAuthSettingsService.class);
        when(settings.current()).thenReturn(new LocalAuthSettings(1L, false, 0L, Instant.EPOCH));
        return new ApplicationContextRunner()
                .withInitializer(context -> {
                    var sources = context.getEnvironment().getPropertySources();
                    sources.remove(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME);
                    sources.remove(StandardEnvironment.SYSTEM_PROPERTIES_PROPERTY_SOURCE_NAME);
                    sources.addFirst(new SystemEnvironmentPropertySource("test-env", variables));
                    yaml.forEach(sources::addLast);
                    // Register the service mock without triggering JPA persistence injection.
                    context.getBeanFactory().registerSingleton("handoverService", mock(SkillHandoverService.class));
                })
                .withBean(LocalAuthSettingsService.class, () -> settings)
                .withBean(LocalCredentialRepository.class, () -> mock(LocalCredentialRepository.class))
                .withBean(SkillOwnershipConversionService.class, () -> mock(SkillOwnershipConversionService.class))
                .withBean(HandoverRequestQueryRepository.class, () -> mock(HandoverRequestQueryRepository.class))
                .withBean(ApiResponseFactory.class, () -> mock(ApiResponseFactory.class))
                .withUserConfiguration(AuthMeResponseAssembler.class, SkillHandoverController.class,
                        SkillOwnershipConversionTask.class);
    }
}
