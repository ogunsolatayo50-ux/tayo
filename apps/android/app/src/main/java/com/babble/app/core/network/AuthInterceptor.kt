package com.babble.app.core.network

import com.babble.app.core.security.TokenManager
import okhttp3.Interceptor
import okhttp3.Response
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AuthInterceptor @Inject constructor(
    private val tokenManager: TokenManager
) : Interceptor {

    override fun intercept(chain: Interceptor.Chain): Response {
        val token = tokenManager.getAccessToken()
        val request = if (token != null) {
            chain.request().newBuilder()
                .addHeader("Authorization", "Bearer $token")
                .build()
        } else {
            chain.request()
        }
        return chain.proceed(request)
    }
}

// ─── Certificate Pinner ───────────────────────────────────────────────────────

object CertificatePinner {
    fun create(): okhttp3.CertificatePinner =
        okhttp3.CertificatePinner.Builder()
            // Replace with your actual SHA-256 pin before production deployment
            // keytool -printcert -jarfile app-release.apk
            .add("api.babble.app", "sha256/REPLACE_WITH_ACTUAL_PIN_BEFORE_PRODUCTION=")
            .add("api.babble.app", "sha256/REPLACE_WITH_BACKUP_PIN_BEFORE_PRODUCTION=")
            .build()
}
