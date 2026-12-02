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
import java.util.UUID;

import jakarta.ws.rs.core.Response;
import org.keycloak.admin.client.CreatedResponseUtil;
import org.keycloak.admin.client.Keycloak;
import org.keycloak.admin.client.resource.UserResource;
import org.keycloak.representations.idm.CredentialRepresentation;
import org.keycloak.representations.idm.RoleRepresentation;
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

    /**
     * Check whether an account with the given email or username already exists in Keycloak.
     */
    public boolean userExistsByEmailOrUsername(String email) {
        List<UserRepresentation> byEmail = adminKeycloak.realm(realm)
                .users()
                .searchByEmail(email, true);
        if (byEmail != null && !byEmail.isEmpty()) {
            return true;
        }
        List<UserRepresentation> byUsername = adminKeycloak.realm(realm)
                .users()
                .searchByUsername(email, true);
        return byUsername != null && !byUsername.isEmpty();
    }

    /**
     * Fetch a Realm Role representation from Keycloak (e.g. STUDENT).
     */
    public RoleRepresentation getRealmRole(String roleName) {
        return adminKeycloak.realm(realm)
                .roles()
                .get(roleName)
                .toRepresentation();
    }

    /**
     * Create a student user in Keycloak with a temporary initial password and assign the Realm Role.
     * Returns the UUID string generated by Keycloak.
     */
    public String createStudentUser(String email, String fullName, String initialPassword, RoleRepresentation realmRole) {
        return createUser(email, fullName, initialPassword, realmRole);
    }

    /**
     * Create a user in Keycloak with a temporary initial password and assign the given Realm Role.
     * Returns the UUID string generated by Keycloak.
     */
    public String createUser(String email, String fullName, String initialPassword, RoleRepresentation realmRole) {
        UserRepresentation userRep = new UserRepresentation();
        userRep.setUsername(email);
        userRep.setEmail(email);
        userRep.setEmailVerified(true);
        userRep.setEnabled(true);

        String trimmedName = fullName != null ? fullName.trim() : "";
        int lastSpace = trimmedName.lastIndexOf(' ');
        if (lastSpace > 0) {
            userRep.setLastName(trimmedName.substring(0, lastSpace).trim());
            userRep.setFirstName(trimmedName.substring(lastSpace + 1).trim());
        } else {
            userRep.setFirstName(trimmedName);
        }

        CredentialRepresentation credential = new CredentialRepresentation();
        credential.setType(CredentialRepresentation.PASSWORD);
        credential.setValue(initialPassword);
        credential.setTemporary(true);
        userRep.setCredentials(Collections.singletonList(credential));

        String keycloakUserId;
        try (Response response = adminKeycloak.realm(realm).users().create(userRep)) {
            int status = response.getStatus();
            if (status != 201) {
                String body = response.hasEntity() ? response.readEntity(String.class) : "";
                throw new RuntimeException("Keycloak failed to create user [" + email + "] (HTTP " + status + "): " + body);
            }
            keycloakUserId = CreatedResponseUtil.getCreatedId(response);
        }

        try {
            if (realmRole != null) {
                adminKeycloak.realm(realm)
                        .users()
                        .get(keycloakUserId)
                        .roles()
                        .realmLevel()
                        .add(Collections.singletonList(realmRole));
            }
        } catch (Exception e) {
            deleteUserQuietly(keycloakUserId);
            throw new RuntimeException("Failed to assign realm role to Keycloak user [" + email + "]: " + e.getMessage(), e);
        }

        return keycloakUserId;
    }

    /**
     * Compensating rollback helper: remove a user from Keycloak without throwing.
     */
    public void deleteUserQuietly(String keycloakUserId) {
        try {
            adminKeycloak.realm(realm).users().get(keycloakUserId).remove();
            log.info("Rolled back Keycloak user: {}", keycloakUserId);
        } catch (Exception ex) {
            log.error("Failed to rollback Keycloak user [{}]: {}", keycloakUserId, ex.getMessage(), ex);
        }
    }

    /**
     * Enable or disable a user on Keycloak. When disabling with revokeSessions=true,
     * all active SSO sessions and refresh tokens for that user are immediately revoked.
     */
    public void setUserEnabled(UUID userId, boolean enabled, boolean revokeSessions) {
        UserResource userResource = adminKeycloak.realm(realm).users().get(userId.toString());
        UserRepresentation rep = userResource.toRepresentation();
        rep.setEnabled(enabled);
        userResource.update(rep);

        if (!enabled && revokeSessions) {
            userResource.logout();
            log.info("Disabled Keycloak user [{}] and revoked all active sessions", userId);
        } else {
            log.info("Updated Keycloak user [{}] enabled={}", userId, enabled);
        }
    }
}