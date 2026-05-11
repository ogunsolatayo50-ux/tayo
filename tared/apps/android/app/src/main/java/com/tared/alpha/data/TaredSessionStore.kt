package com.tared.alpha.data

import android.content.Context

data class StoredTaredSession(
    val token: String,
    val userId: String?,
    val deviceId: String?,
)

class TaredSessionStore(context: Context) {
    private val preferences = context.getSharedPreferences("tared_alpha_session", Context.MODE_PRIVATE)

    fun save(token: String, userId: String?, deviceId: String?) {
        preferences.edit()
            .putString("token", token)
            .putString("userId", userId)
            .putString("deviceId", deviceId)
            .apply()
    }

    fun load(): StoredTaredSession? {
        val token = preferences.getString("token", null) ?: return null
        return StoredTaredSession(
            token = token,
            userId = preferences.getString("userId", null),
            deviceId = preferences.getString("deviceId", null),
        )
    }

    fun clear() {
        preferences.edit().clear().apply()
    }
}
