package com.voltfit.api.controller;

import io.swagger.v3.oas.annotations.Hidden;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/health")
@Hidden
public class HealthController {

    @GetMapping
    public ResponseEntity health() {
        return ResponseEntity.ok(Map.of("status", "UP"));
    }
}