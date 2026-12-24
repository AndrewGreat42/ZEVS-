package com.zevs.hotelcrm.exception;

import java.sql.SQLException;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class ApiErrorHandler {
    record ApiError(String code, String message) {
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<ApiError> status(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(new ApiError(
                ex instanceof Errors.RoomUnavailable ? "ROOM_NOT_AVAILABLE" : "HTTP_" + ex.getStatusCode().value(), ex.getReason() == null ? "Request failed" : ex.getReason()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiError> validation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .map(error -> error.getField() + ": " + error.getDefaultMessage())
                .reduce((a, b) -> a + "; " + b).orElse("Invalid input");
        return ResponseEntity.badRequest().body(new ApiError("VALIDATION_ERROR", message));
    }

    @ExceptionHandler({org.springframework.http.converter.HttpMessageNotReadableException.class,
            org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class,
            org.springframework.web.bind.MissingServletRequestParameterException.class})
    ResponseEntity<ApiError> invalid(Exception ex) {
        return ResponseEntity.badRequest().body(new ApiError("INVALID_REQUEST", "Invalid request parameters or body"));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ApiError> conflict(DataIntegrityViolationException ex) {
        for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
            if (cause instanceof SQLException sql) {
                if ("23P01".equals(sql.getSQLState()))
                    return ResponseEntity.status(409).body(new ApiError("ROOM_NOT_AVAILABLE", "Room is unavailable for these dates"));
                if ("23505".equals(sql.getSQLState()))
                    return ResponseEntity.status(409).body(new ApiError("DUPLICATE", "Record already exists"));
                if ("22003".equals(sql.getSQLState()))
                    return ResponseEntity.badRequest().body(new ApiError("INVALID_AMOUNT", "Amount exceeds supported range"));
            }
        }
        return ResponseEntity.status(409).body(new ApiError("DATA_CONFLICT", "Record conflicts with database constraints"));
    }
}
