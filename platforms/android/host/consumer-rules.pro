# The native App Host registers these methods against the original JVM class.
-keep class org.weftext.android.host.AndroidLocalHostJni {
    native <methods>;
}
