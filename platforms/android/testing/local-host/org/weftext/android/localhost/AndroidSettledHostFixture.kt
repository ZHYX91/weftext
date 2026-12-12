package org.weftext.android.localhost

internal object AndroidSettledHostFixture {
    @JvmStatic external fun seed(fd: Int): Int
    @JvmStatic external fun open(fd: Int, noBackupPath: ByteArray, mode: Int): Long
    @JvmStatic external fun revoke(): Int
    @JvmStatic external fun stop(): Int
    @JvmStatic external fun fill(fd: Int): Int
    @JvmStatic external fun source(fd: Int): Int
    @JvmStatic external fun lock(fd: Int): Int
    @JvmStatic external fun prelocked(fd: Int, noBackupPath: ByteArray): Long
    @JvmStatic external fun author(fd: Int, operationId: ByteArray): Int
}
