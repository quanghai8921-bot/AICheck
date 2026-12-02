package com.nguyenquanghai.aicheck.exception;

import com.nguyenquanghai.aicheck.dto.response.ErrorLoginResponse;
import jakarta.persistence.EntityNotFoundException;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.time.LocalDateTime;

/**
 * Centralized exception handling.
 * Every error is returned in the same JSON shape and internal details
 * (stack traces, SQL errors, upstream responses) are never exposed to the client.
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    // Errors returned by Keycloak when calling its token endpoint
    @ExceptionHandler(HttpStatusCodeException.class)
    public ResponseEntity<ErrorLoginResponse> handleKeycloakHttpException(HttpStatusCodeException ex,
            HttpServletRequest request) {
        HttpStatusCode upstreamStatus = ex.getStatusCode();
        String responseBody = ex.getResponseBodyAsString();
        if (responseBody != null && responseBody.toLowerCase().contains("account disabled")) {
            return buildError(HttpStatus.FORBIDDEN,
                    "Tài khoản của bạn đã bị khóa hoặc tạm ngưng. Vui lòng liên hệ quản trị viên.", request);
        }
        if (upstreamStatus.value() == HttpStatus.UNAUTHORIZED.value()
                || upstreamStatus.value() == HttpStatus.BAD_REQUEST.value()) {
            return buildError(HttpStatus.UNAUTHORIZED,
                    "Invalid credentials. Please verify your username and password.", request);
        }
        // Any other upstream failure is reported as a gateway error, not as a credential problem
        return buildError(HttpStatus.BAD_GATEWAY,
                "The authentication server returned an error. Please try again later.", request);
    }

    // Requested resource does not exist (exam, student, teacher...)
    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<ErrorLoginResponse> handleNotFound(EntityNotFoundException ex, HttpServletRequest request) {
        return buildError(HttpStatus.NOT_FOUND, ex.getMessage(), request);
    }

    // Authenticated user lacks permission (e.g. @PreAuthorize failure or explicit ownership check)
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorLoginResponse> handleAccessDenied(AccessDeniedException ex,
            HttpServletRequest request) {
        return buildError(HttpStatus.FORBIDDEN, ex.getMessage(), request);
    }

    // Business rule violations (e.g. exam hasn't started, exam is over, already submitted, invalid input)
    @ExceptionHandler({ IllegalStateException.class, IllegalArgumentException.class })
    public ResponseEntity<ErrorLoginResponse> handleBadRequest(RuntimeException ex, HttpServletRequest request) {
        return buildError(HttpStatus.BAD_REQUEST, ex.getMessage(), request);
    }

    // Bean Validation failures on @Valid request bodies
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorLoginResponse> handleValidation(MethodArgumentNotValidException ex,
            HttpServletRequest request) {
        String errorMsg = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> err.getField() + ": " + err.getDefaultMessage())
                .findFirst()
                .orElse("Validation failed");
        return buildError(HttpStatus.BAD_REQUEST, errorMsg, request);
    }

    // Malformed JSON body or wrong value types inside the body
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorLoginResponse> handleUnreadableBody(HttpMessageNotReadableException ex,
            HttpServletRequest request) {
        return buildError(HttpStatus.BAD_REQUEST, "Malformed request body.", request);
    }

    // Invalid path/query parameter type (e.g. a non-UUID value for {examId})
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorLoginResponse> handleTypeMismatch(MethodArgumentTypeMismatchException ex,
            HttpServletRequest request) {
        return buildError(HttpStatus.BAD_REQUEST, "Invalid value for parameter '" + ex.getName() + "'.", request);
    }

    // Database constraint violations (e.g. UNIQUE, FOREIGN KEY)
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorLoginResponse> handleDataIntegrityViolation(DataIntegrityViolationException ex,
            HttpServletRequest request) {
        Throwable rootCause = ex.getMostSpecificCause();
        String detail = rootCause.getMessage();
        if (detail != null) {
            String lowerDetail = detail.toLowerCase();
            if (lowerDetail.contains("duplicate key") || lowerDetail.contains("unique")) {
                return buildError(HttpStatus.CONFLICT,
                        "Dữ liệu đã tồn tại trong hệ thống. Vui lòng kiểm tra lại.", request);
            }
            if (lowerDetail.contains("foreign key")) {
                return buildError(HttpStatus.CONFLICT,
                        "Không thể thực hiện thao tác do dữ liệu đang được liên kết.", request);
            }
        }
        return buildError(HttpStatus.CONFLICT,
                "Dữ liệu vi phạm ràng buộc của hệ thống. Vui lòng kiểm tra lại.", request);
    }

    // Uploaded file exceeds configured max-file-size / max-request-size
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorLoginResponse> handleMaxUploadSize(MaxUploadSizeExceededException ex,
            HttpServletRequest request) {
        return buildError(HttpStatus.BAD_REQUEST, "Uploaded file exceeds the maximum allowed size.", request);
    }

    // Fallback for everything else
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorLoginResponse> handleGenericException(Exception ex, HttpServletRequest request) {
        // Spring MVC exceptions (404 no handler, 405 method not allowed, 415 media type...) carry their own status
        if (ex instanceof ErrorResponse errorResponse) {
            HttpStatus status = HttpStatus.resolve(errorResponse.getStatusCode().value());
            if (status != null && status.is4xxClientError()) {
                return buildError(status, status.getReasonPhrase(), request);
            }
        }

        log.error("Unhandled exception on [{} {}]", request.getMethod(), request.getRequestURI(), ex);
        return buildError(HttpStatus.INTERNAL_SERVER_ERROR,
                "An unexpected error occurred. Please try again later.", request);
    }

    private ResponseEntity<ErrorLoginResponse> buildError(HttpStatus status, String message,
            HttpServletRequest request) {
        ErrorLoginResponse errorResponse = ErrorLoginResponse.builder()
                .timestamp(LocalDateTime.now())
                .status(status.value())
                .error(status.getReasonPhrase())
                .message(message)
                .path(request.getRequestURI())
                .build();

        return ResponseEntity.status(status).body(errorResponse);
    }
}
