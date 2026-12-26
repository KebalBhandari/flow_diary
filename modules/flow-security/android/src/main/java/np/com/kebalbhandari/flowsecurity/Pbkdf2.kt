package np.com.kebalbhandari.flowsecurity

import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

// One block of PBKDF2-HMAC-SHA256. Android's own version needs API 26, and the app supports 24.
internal fun pbkdf2Sha256(password: ByteArray, salt: ByteArray, iterations: Int): ByteArray {
  val mac = Mac.getInstance("HmacSHA256")
  mac.init(SecretKeySpec(password, "HmacSHA256"))
  mac.update(salt)
  mac.update(byteArrayOf(0, 0, 0, 1))
  val block = mac.doFinal()
  val result = block.copyOf()
  for (round in 1 until iterations) {
    mac.update(block)
    mac.doFinal(block, 0)
    for (i in result.indices) result[i] = (result[i].toInt() xor block[i].toInt()).toByte()
  }
  return result
}

internal fun String.hexToBytes(): ByteArray = chunked(2).map { it.toInt(16).toByte() }.toByteArray()

internal fun ByteArray.toHex(): String = joinToString("") { "%02x".format(it) }
