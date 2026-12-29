import Foundation
import Capacitor
import StoreKit

@objc(StoreKitIAPPlugin)
public class StoreKitIAPPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StoreKitIAPPlugin"
    public let jsName = "StoreKitIAP"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise)
    ]

    private var updatesTask: Task<Void, Never>?

    override public func load() {
        super.load()
        if #available(iOS 15.0, *) {
            updatesTask = Task.detached(priority: .background) {
                for await result in Transaction.updates {
                    if case .verified(let transaction) = result {
                        await transaction.finish()
                    }
                }
            }
        }
    }

    deinit {
        updatesTask?.cancel()
    }

    @objc func getProducts(_ call: CAPPluginCall) {
        guard let ids = call.getArray("productIds", String.self), !ids.isEmpty else {
            call.resolve(["products": []])
            return
        }

        if #available(iOS 15.0, *) {
            Task {
                do {
                    let storeProducts = try await Product.products(for: ids)
                    let mapped: [[String: Any]] = storeProducts.map { p in
                        [
                            "id": p.id,
                            "displayName": p.displayName,
                            "description": p.description,
                            "displayPrice": p.displayPrice
                        ]
                    }
                    call.resolve(["products": mapped])
                } catch {
                    call.resolve(["products": [], "error": error.localizedDescription])
                }
            }
        } else {
            call.resolve(["products": [], "error": "Requires iOS 15.0+"])
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"), !productId.isEmpty else {
            call.resolve(["ok": false, "error": "Missing productId"])
            return
        }

        if #available(iOS 15.0, *) {
            Task {
                do {
                    let products = try await Product.products(for: [productId])
                    guard let product = products.first else {
                        call.resolve(["ok": false, "error": "Product not found in App Store"])
                        return
                    }

                    let purchaseResult = try await product.purchase()
                    switch purchaseResult {
                    case .success(let verification):
                        switch verification {
                        case .verified(let transaction):
                            await transaction.finish()
                            call.resolve([
                                "ok": true,
                                "productId": transaction.productID,
                                "transactionId": String(transaction.id)
                            ])
                        case .unverified(_, let verifyError):
                            call.resolve([
                                "ok": false,
                                "error": verifyError.localizedDescription
                            ])
                        }
                    case .userCancelled:
                        call.resolve(["ok": false, "cancelled": true])
                    case .pending:
                        call.resolve(["ok": false, "pending": true])
                    @unknown default:
                        call.resolve(["ok": false, "error": "Unknown purchase state"])
                    }
                } catch {
                    call.resolve(["ok": false, "error": error.localizedDescription])
                }
            }
        } else {
            call.resolve(["ok": false, "error": "Requires iOS 15.0+"])
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        if #available(iOS 15.0, *) {
            Task {
                do {
                    try await AppStore.sync()
                    var activeIds: [String] = []
                    for await result in Transaction.currentEntitlements {
                        if case .verified(let transaction) = result {
                            if transaction.revocationDate == nil {
                                activeIds.append(transaction.productID)
                            }
                        }
                    }
                    call.resolve(["ok": true, "activeProductIds": activeIds])
                } catch {
                    call.resolve(["ok": false, "error": error.localizedDescription])
                }
            }
        } else {
            call.resolve(["ok": false, "error": "Requires iOS 15.0+"])
        }
    }
}
