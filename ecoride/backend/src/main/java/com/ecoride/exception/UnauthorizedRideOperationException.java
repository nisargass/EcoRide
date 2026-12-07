package com.ecoride.exception;

public class UnauthorizedRideOperationException extends RuntimeException {
    public UnauthorizedRideOperationException(String message) {
        super(message);
    }
}
