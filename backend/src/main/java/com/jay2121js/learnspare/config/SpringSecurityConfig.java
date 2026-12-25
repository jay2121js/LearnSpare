package com.jay2121js.learnspare.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.builders.AuthenticationManagerBuilder;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.jay2121js.learnspare.filter.JwtFilter;

import java.util.Arrays;
import org.springframework.security.web.context.RequestAttributeSecurityContextRepository;

@Configuration
@EnableWebSecurity
@EnableAsync
public class SpringSecurityConfig {

    @Value("${app.frontend-uri:${FRONTEND_URI:${Frontend_URI:http://localhost:3000}}}")
    private String frontendUri;

    private final UserDetailsService userDetailsService;
    @Value("${METRICS_TOKEN:}") private String metricsToken;
    @Value("${springdoc.api-docs.enabled:false}") private boolean docsEnabled;
    private final JwtFilter jwtFilter;

    public SpringSecurityConfig(UserDetailsService userDetailsService, JwtFilter jwtFilter) {
        this.userDetailsService = userDetailsService;
        this.jwtFilter = jwtFilter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                // 1) CORS
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                // 2) Disable CSRF
                .csrf(csrf -> csrf.disable())
                // 3) Stateless sessions
                .securityContext(sc -> sc.securityContextRepository(new RequestAttributeSecurityContextRepository()))
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(errors -> errors.authenticationEntryPoint(
                        new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
                // 4) CSP headers
                .headers(h -> h.contentSecurityPolicy(csp ->
                        csp.policyDirectives(
                                "default-src 'self'; " +
                                        "img-src 'self' data: https://res.cloudinary.com https://images.unsplash.com https://images.pexels.com https://randomuser.me https://burst.shopifycdn.com; " +
                                        "font-src 'self' data:; " +
                                        "style-src 'self' 'unsafe-inline'; " +
                                        "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
                                        "media-src 'self' https://res.cloudinary.com;"
                        )
                ))

                // 5) Authorization rules
                .authorizeHttpRequests(auth -> auth
                        // Allow all preflight CORS OPTIONS
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        // These requests depend on an authenticated user.
                        .requestMatchers("/Public/enrolled-ids", "/Public/owned-ids",
                                "/Public/is-enrolled/**", "/Public/session", "/Student/**").authenticated()
                        .requestMatchers("/Public/courses","/Public/Student","/Public/Instructor","/Public/video").denyAll()
                        .requestMatchers("/Public/**","/webhook/cloudinary","/auth/google/**","/actuator/health","/actuator/health/**").permitAll()
                        .requestMatchers("/actuator/prometheus").access((authentication,ctx)->new org.springframework.security.authorization.AuthorizationDecision(
                            !metricsToken.isBlank() && ("Bearer "+metricsToken).equals(ctx.getRequest().getHeader("Authorization"))))
                        .requestMatchers("/actuator/**").denyAll()
                        .requestMatchers("/swagger-ui/**","/swagger-ui.html","/v3/api-docs/**","/v3/api-docs.yaml")
                            .access((authentication,ctx)->new org.springframework.security.authorization.AuthorizationDecision(docsEnabled))
                        .requestMatchers("/Instructor/**").hasRole("TEACHER")
                        // No admin role is currently defined.
                        .requestMatchers("/Admin/**").denyAll()
                        .requestMatchers("/Courses/**", "/User/**", "/Video/**").authenticated()
                        .requestMatchers("/","/error","/index.html","/assets/**","/signup","/login","/CoursePage","/my-learning","/profile","/about","/settings","/courses/**","/stream/**","/verify/**").permitAll()
                        .anyRequest().denyAll()
                )

                // 6) JWT filter
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();


        configuration.setAllowedOrigins(java.util.List.of(frontendUri.trim().replaceAll("/+$", "")));

        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(Arrays.asList("Authorization", "Content-Type", "X-Requested-With", "Accept", "Range"));

        configuration.setExposedHeaders(java.util.List.of("Content-Range","Accept-Ranges","X-Request-Id","Retry-After"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(HttpSecurity http) throws Exception {
        AuthenticationManagerBuilder authBuilder = http.getSharedObject(AuthenticationManagerBuilder.class);
        authBuilder.userDetailsService(userDetailsService).passwordEncoder(passwordEncoder());
        return authBuilder.build();
    }
}
