package com.nguyenquanghai.aicheck.security.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nguyenquanghai.aicheck.dto.response.LoginResponse;
import com.nguyenquanghai.aicheck.dto.response.TokenResponse;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Collections;
import java.util.List;

import org.keycloak.admin.client.Keycloak;
import org.keycloak.representations.idm.UserRepresentation;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;

@Slf4j
@Service
@RequiredArgsConstructor
public class KeycloakAuthService {

    @Value("${keycloak.auth-server-url}")
    private String serverUrl;

    @Value("${keycloak.realm}")
    private String realm;

    @Value("${keycloak.client-id:aicheck_app-client}")
    private String clientId;

    @Value("${keycloak.client-secret:}")
    private String clientSecret;

    @Value("${keycloak.admin.username}")
    private String adminUsername;

    @Value("${keycloak.admin.password}")
    private String adminPassword;

    private final Keycloak adminKeycloak;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public String getClientId() {
        return clientId;
    }

    public String getClientSecret() {
        return clientSecret;
    }

    /**
     * Centralized login through Keycloak using the single aicheck_app-client client
     */
    public LoginResponse login(String email, String password) {
        TokenResponse token = loginWithKeycloak(email, password, this.clientId, this.clientSecret);
        String role = extractRoleFromToken(token.getAccess_token());

        return LoginResponse.builder()
                .accessToken(token.getAccess_token())
                .tokenType("Bearer")
                .expiresIn(token.getExpires_in())
                .role(role != null ? role : "STUDENT")
                .build();
    }

    /**
     * Extract the role from the access token (supports both aicheck_app-client Client Roles and Realm Roles)
     */
    public String extractRoleFromToken(String accessToken) {
        try {
            String[] parts = accessToken.split("\\.");
            if (parts.length >= 2) {
                String payload = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
                JsonNode rootNode = objectMapper.readTree(payload);

                // 1. Check Client Roles in resource_access
                JsonNode resourceAccess = rootNode.get("resource_access");
                if (resourceAccess != null) {
                    JsonNode clientNode = resourceAccess.get(this.clientId);
                    if (clientNode != null && clientNode.has("roles")) {
                        String role = matchKnownRole(clientNode.get("roles"));
                        if (role != null) return role;
                    }
                    for (JsonNode cNode : resourceAccess) {
                        if (cNode.has("roles")) {
                            String role = matchKnownRole(cNode.get("roles"));
                            if (role != null) return role;
                        }
                    }
                }

                // 2. Check Realm Roles in realm_access
                JsonNode realmAccess = rootNode.get("realm_access");
                if (realmAccess != null && realmAccess.has("roles")) {
                    String role = matchKnownRole(realmAccess.get("roles"));
                    if (role != null) return role;
                }
            }
        } catch (Exception e) {
            log.warn("Could not extract role from JWT: {}", e.getMessage());
        }
        return null;
    }

    private String matchKnownRole(JsonNode rolesArray) {
        for (JsonNode roleNode : rolesArray) {
            String r = roleNode.asText().toUpperCase();
            if ("ADMIN".equals(r) || "ADMINISTRATOR".equals(r)) {
                return "ADMIN";
            }
            if ("TEACHER".equals(r)) {
                return "TEACHER";
            }
            if ("STUDENT".equals(r)) {
                return "STUDENT";
            }
        }
        return null;
    }

    public TokenResponse loginWithKeycloak(String username, String password) {
        return loginWithKeycloak(username, password, this.clientId, this.clientSecret);
    }

    public TokenResponse loginWithKeycloak(String username, String password, String clientId) {
        return loginWithKeycloak(username, password, clientId, this.clientSecret);
    }

    public TokenResponse loginWithKeycloak(String username, String password, String clientId, String clientSecret) {
        String tokenUrl = serverUrl + "/realms/" + realm + "/protocol/openid-connect/token";

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
        body.add("grant_type", "password");
        body.add("client_id", clientId);
        if (clientSecret != null && !clientSecret.isBlank()) {
            body.add("client_secret", clientSecret);
        }
        body.add("username", username);
        body.add("password", password);

        HttpEntity<MultiValueMap<String, String>> request = new HttpEntity<>(body, headers);

        try {
            ResponseEntity<TokenResponse> response = restTemplate.postForEntity(tokenUrl, request, TokenResponse.class);
            return response.getBody();
        } catch (HttpStatusCodeException e) {
            log.error("Keycloak returned HTTP status {} from endpoint [{}]. Error response: {}",
                    e.getStatusCode(), tokenUrl, e.getResponseBodyAsString());
            throw e;
        } catch (ResourceAccessException e) {
            log.error(
                    "Cannot connect to the Keycloak server at [{}]. Please check if Keycloak has started successfully: {}",
                    tokenUrl, e.getMessage());
            throw new RuntimeException("Cannot connect to the Keycloak authentication server!");
        } 
    }

    public void sendResetPasswordEmail(String email) {
        // Find user by Email in Realm "aicheck"
        List<UserRepresentation> users = adminKeycloak.realm(realm)
                .users()
                .searchByEmail(email, true);
        if (users == null || users.isEmpty()) {
            throw new RuntimeException("No account found associated with the email: " + email);
        }
        String userId = users.get(0).getId();
        // Request Keycloak to send an email with the UPDATE_PASSWORD link
        adminKeycloak.realm(realm)
                .users()
                .get(userId)
                .executeActionsEmail(Collections.singletonList("UPDATE_PASSWORD"));
        log.info("Password reset email sent to user: {}", email);
    }
}