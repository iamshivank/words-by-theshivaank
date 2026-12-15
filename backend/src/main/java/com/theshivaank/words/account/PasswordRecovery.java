package com.theshivaank.words.account;

import com.theshivaank.words.common.BadRequestException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.Base64;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class PasswordRecovery {
    private static final Logger log = LoggerFactory.getLogger(PasswordRecovery.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private final OwnerAccountService accounts;
    private final OwnerAccountRepository repository;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final PasswordEncoder encoder;
    private final Clock clock;
    private final ResetMailer mailer;

    public PasswordRecovery(OwnerAccountService accounts, OwnerAccountRepository repository, JdbcTemplate jdbc,
            TransactionTemplate tx, PasswordEncoder encoder, Clock clock, ResetMailer mailer) {
        this.accounts = accounts;
        this.repository = repository;
        this.jdbc = jdbc;
        this.tx = tx;
        this.encoder = encoder;
        this.clock = clock;
        this.mailer = mailer;
    }

    public boolean configured() {
        return mailer.configured();
    }

    // Run the entire lookup and delivery off the request thread, including for unknown addresses.
    public void request(String email) {
        try {
            var owner = accounts.snapshot();
            if (!owner.email().equalsIgnoreCase(email.strip())) return;
            byte[] bytes = new byte[32];
            RANDOM.nextBytes(bytes);
            String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            byte[] hash = digest(token);
            String recipient = tx.execute(status -> {
                var account = repository.lockOwner();
                if (!account.getEmail().equalsIgnoreCase(email.strip())) return null;
                int version = account.getTokenVersion();
                jdbc.update("DELETE FROM password_reset WHERE expires_at <= now() OR token_version <> ?", version);
                // Concurrent requests share this limit across instances. A resend leaves prior links usable.
                int sent = jdbc.update("""
                        INSERT INTO password_reset (token_hash, token_version)
                        SELECT ?, ? WHERE NOT EXISTS
                          (SELECT 1 FROM password_reset WHERE created_at > now() - interval '1 minute')
                          AND (SELECT count(*) FROM password_reset) < 3
                        """, hash, version);
                return sent == 1 ? account.getEmail() : null;
            });
            if (recipient != null) mailer.send(recipient, token);
        } catch (RuntimeException failure) {
            // Provider exceptions may include the request body, recipient, or reset URL.
            log.error("Password recovery failed ({})", failure.getClass().getSimpleName());
        }
    }

    public void reset(String token, String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BadRequestException("Use a password of at most 72 UTF-8 bytes.");
        }
        accounts.snapshot(); // Apply any pending environment reset before checking the version.
        tx.executeWithoutResult(status -> {
            var account = repository.lockOwner();
            int used = jdbc.update("""
                    DELETE FROM password_reset
                    WHERE token_hash = ? AND token_version = ? AND expires_at > clock_timestamp()
                    """, digest(token), account.getTokenVersion());
            if (used != 1) throw new BadRequestException("This link is invalid or expired. Request a new one.");
            account.setPasswordHash(encoder.encode(password));
            account.setPasswordChangedAt(clock.instant());
            account.bumpTokenVersion();
            jdbc.update("DELETE FROM password_reset");
        });
        accounts.reload();
    }

    private static byte[] digest(String token) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
