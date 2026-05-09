package com.babble.app

import android.app.Application
import dagger.hilt.android.HiltAndroidApp
import com.babble.app.core.network.SocketManager

@HiltAndroidApp
class BabbleApp : Application() {

    override fun onCreate() {
        super.onCreate()
        instance = this
    }

    override fun onTerminate() {
        super.onTerminate()
        SocketManager.instance?.disconnect()
    }

    companion object {
        lateinit var instance: BabbleApp
            private set
    }
}
