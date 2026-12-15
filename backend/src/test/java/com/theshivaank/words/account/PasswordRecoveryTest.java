package com.theshivaank.words.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.theshivaank.words.support.OwnerSession;
import com.theshivaank.words.support.PostgresIntegrationTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

class PasswordRecoveryTest extends PostgresIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordRecovery recovery;
    @Autowired OwnerAccountService accounts;
    @MockitoBean ResetMailer mailer;

    @AfterEach
    void clean() {
        jdbc.update("DELETE FROM password_reset");
    }

    private ResultActions request(String email) throws Exception {
        return mvc.perform(post("/api/v1/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\"}"));
    }

    private ResultActions reset(String token, String password) throws Exception {
        return mvc.perform(post("/api/v1/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"" + token + "\",\"newPassword\":\"" + password + "\"}"));
    }

    private String captureToken() {
        var token = ArgumentCaptor.forClass(String.class);
        verify(mailer, timeout(5000)).send(eq(OWNER_EMAIL), token.capture());
        return token.getValue();
    }

    @Test
    void requestDoesNotDiscloseWhetherEmailExists() throws Exception {
        recovery.request("someone@example.com");
        verifyNoInteractions(mailer);
        request(OWNER_EMAIL).andExpect(status().isServiceUnavailable());
        when(mailer.configured()).thenReturn(true);
        request("someone@example.com").andExpect(status().isNoContent());
        request(OWNER_EMAIL.toUpperCase()).andExpect(status().isNoContent());
        String token = captureToken();
        assertThat(token).matches("[A-Za-z0-9_-]{43}");
        assertThat(jdbc.queryForObject("SELECT octet_length(token_hash) FROM password_reset", Integer.class))
                .isEqualTo(32);
    }

    @Test
    void expiredLinksAndStaleAccountVersionsAreRejected() throws Exception {
        recovery.request(OWNER_EMAIL);
        String token = captureToken();
        jdbc.update("UPDATE password_reset SET expires_at = now() - interval '1 minute'");
        reset(token, OWNER_PASSWORD).andExpect(status().isBadRequest());
        jdbc.update("UPDATE password_reset SET expires_at = now() + interval '1 minute', token_version = 0");
        reset(token, OWNER_PASSWORD).andExpect(status().isBadRequest());
    }

    @Test
    void oneUseOnlyAndSignsOutExistingDevices() throws Exception {
        var cookie = OwnerSession.signIn(mvc);
        recovery.request(OWNER_EMAIL);
        recovery.request(OWNER_EMAIL);
        String token = captureToken();
        String changed = "a fresh page to write on";
        reset(token, "short").andExpect(status().isBadRequest());
        reset(token, changed).andExpect(status().isNoContent());
        try {
            assertThat(accounts.credentialsMatch(OWNER_EMAIL, changed)).isTrue();
            assertThat(accounts.credentialsMatch(OWNER_EMAIL, OWNER_PASSWORD)).isFalse();
            mvc.perform(get("/api/v1/auth/me").cookie(cookie))
                    .andExpect(jsonPath("$.authenticated").value(false));
            reset(token, changed).andExpect(status().isBadRequest());
        } finally {
            accounts.changePassword(changed, OWNER_PASSWORD);
        }
    }
}
