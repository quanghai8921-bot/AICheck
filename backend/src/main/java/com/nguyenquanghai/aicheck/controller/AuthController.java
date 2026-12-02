package com.nguyenquanghai.aicheck.controller;

import com.nguyenquanghai.aicheck.dto.request.ForgotPasswordRequest;
import com.nguyenquanghai.aicheck.dto.request.LoginRequest;
import com.nguyenquanghai.aicheck.dto.response.LoginResponse;
import com.nguyenquanghai.aicheck.dto.response.MessageResponse;
import com.nguyenquanghai.aicheck.security.service.KeycloakAuthService;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final KeycloakAuthService keycloakAuthService;

    public AuthController(KeycloakAuthService keycloakAuthService) {
        this.keycloakAuthService = keycloakAuthService;
    }
    
    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        LoginResponse response = keycloakAuthService.login(request.getEmail(), request.getPassword());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> studentForgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        keycloakAuthService.sendResetPasswordEmail(request.getEmail());
        return ResponseEntity.ok(new MessageResponse("The password reset link has been sent to your email."));
    }
}
