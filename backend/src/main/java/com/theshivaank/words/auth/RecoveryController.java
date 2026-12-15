package com.theshivaank.words.auth;

import com.theshivaank.words.account.PasswordRecovery;
import com.theshivaank.words.account.SessionCookies;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Auth")
public class RecoveryController {
    public record ForgotPassword(@NotBlank @Email @Size(max = 320) String email) {}
    public record ResetPassword(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String token,
            @NotBlank @Size(min = 12, max = 200) String newPassword) {}

    private final PasswordRecovery recovery;
    private final LoginRateLimiter limiter;
    private final TaskExecutor executor;
    private final SessionCookies cookies;

    public RecoveryController(PasswordRecovery recovery, LoginRateLimiter limiter,
            @Qualifier("applicationTaskExecutor") TaskExecutor executor, SessionCookies cookies) {
        this.recovery = recovery;
        this.limiter = limiter;
        this.executor = executor;
        this.cookies = cookies;
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Void> request(@RequestBody @Valid ForgotPassword body, HttpServletRequest request) {
        if (!recovery.configured()) return ResponseEntity.status(503).build();
        String key = "forgot:" + request.getRemoteAddr();
        limiter.checkAllowed(key);
        limiter.recordFailure(key);
        executor.execute(() -> recovery.request(body.email()));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Void> reset(@RequestBody @Valid ResetPassword body, HttpServletRequest request) {
        String key = "reset:" + request.getRemoteAddr();
        limiter.checkAllowed(key);
        limiter.recordFailure(key);
        recovery.reset(body.token(), body.newPassword());
        limiter.reset(key);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookies.clear()).build();
    }
}
