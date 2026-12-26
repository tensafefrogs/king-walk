package kingwalk.android

import android.app.Activity
import android.content.Context
import androidx.core.content.edit
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClient.BillingResponseCode
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import org.json.JSONObject

/**
 * The one-time unlock (Google Play Billing), as the iOS app's (ios/KingWalk/Store.swift): the page shows the offer
 * (offerUnlock in index.html) and asks this to buy, restore or look up the price. On only once the app is free on
 * Google Play ("free" in android/release.json); until then the app sells nothing and locks nothing. The answer is kept,
 * so the app knows it offline. Google Play does not say who paid for the app itself (android/README.md, "Going free").
 */
class Store(private val activity: Activity, private val tell: (JSONObject) -> Unit) {
    private val prefs = activity.getSharedPreferences("store", Context.MODE_PRIVATE)
    private var product: ProductDetails? = null
    private var buying = false
    private val client: BillingClient = BillingClient.newBuilder(activity)
        .setListener { result, purchases -> bought(result, purchases) }
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .enableAutoServiceReconnection()
        .build()

    /** whether everything is open, or null while Google Play hasn't answered (nothing is locked then) */
    val full: Boolean? get() = if (prefs.contains(FULL)) prefs.getBoolean(FULL, false) else null

    fun start() = client.startConnection(object : BillingClientStateListener {
        override fun onBillingSetupFinished(result: BillingResult) {
            if (result.responseCode == BillingResponseCode.OK) { refresh(null); loadPrice {} }
        }
        override fun onBillingServiceDisconnected() {}          // it reconnects by itself
    })

    /** purchases made elsewhere, a delayed payment that went through, a refund */
    fun refresh(result: String?) {
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build()) { r, purchases ->
            if (r.responseCode != BillingResponseCode.OK) { if (result != null) answer("failed"); return@queryPurchasesAsync }
            val owned = purchases.filter(::owns)
            owned.forEach(::acknowledge)
            set(owned.isNotEmpty())
            answer(if (result == null) null else if (owned.isNotEmpty()) "restored" else "none")
        }
    }

    fun handle(action: String) {
        when (action) {
            "buy" -> buy()
            "restore" -> refresh("restored")
            else -> loadPrice { answer(null) }
        }
    }

    fun end() = client.endConnection()

    private fun loadPrice(then: () -> Unit) {
        if (product != null) return then()
        val ask = QueryProductDetailsParams.newBuilder().setProductList(listOf(
            QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build())).build()
        client.queryProductDetailsAsync(ask) { r, found ->
            if (r.responseCode == BillingResponseCode.OK) product = found.productDetailsList.firstOrNull()
            answer(null)
            then()
        }
    }

    private fun buy() = loadPrice {
        val p = product
        if (p == null) { answer("failed"); return@loadPrice }
        activity.runOnUiThread {
            buying = true
            val r = client.launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(
                BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(p).build())).build())
            if (r.responseCode != BillingResponseCode.OK) bought(r, null)
        }
    }

    private fun bought(result: BillingResult, purchases: List<Purchase>?) {
        val asked = buying
        buying = false
        val mine = purchases.orEmpty().filter { PRODUCT in it.products }
        when {
            result.responseCode == BillingResponseCode.OK && mine.any(::owns) -> { mine.filter(::owns).forEach(::acknowledge); set(true); answer("bought") }
            result.responseCode == BillingResponseCode.OK && mine.any { it.purchaseState == Purchase.PurchaseState.PENDING } -> answer("pending")
            result.responseCode == BillingResponseCode.ITEM_ALREADY_OWNED -> refresh("restored")
            result.responseCode == BillingResponseCode.USER_CANCELED -> answer("cancelled")
            asked -> answer("failed")
        }
    }

    private fun owns(p: Purchase) = PRODUCT in p.products && p.purchaseState == Purchase.PurchaseState.PURCHASED

    /** Google refunds a purchase the app doesn't confirm within three days */
    private fun acknowledge(p: Purchase) {
        if (!p.isAcknowledged) client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.purchaseToken).build()) {}
    }

    private fun set(full: Boolean) = prefs.edit { putBoolean(FULL, full) }

    private fun answer(result: String?) {
        val out = JSONObject()
        full?.let { out.put("full", it) }
        product?.oneTimePurchaseOfferDetails?.let { out.put("price", it.formattedPrice) }
        if (result != null) out.put("result", result)
        tell(out)
    }

    private companion object {
        const val PRODUCT = "unlock"          // the one-time product's id in Play Console
        const val FULL = "full"
    }
}
