Use the QR Payment API for POS customer-scan QR payments.

Main flow
Cashier POS creates a transaction.
POS calls POST /api/payment-gateway/v1/payments/generate-qr.
API returns qrString / qrImage / abapay_deeplink / checkout_qr_url.
POS displays the QR on the customer-facing screen.
Customer scans and pays.
Merchant confirms payment using webhook pushback and/or Check Transaction API.
Required request parameters
For /api/payment-gateway/v1/payments/generate-qr:

req_time
merchant_id
tran_id — unique per transaction
amount
currency
payment_option — for KHQR use abapay_khqr
lifetime — when applicable
qr_image_template
hash — signature using the correct algorithm and parameter order
Common response fields
qrString / qr_string
qrImage / qr_img
abapay_deeplink
checkout_qr_url
amount
currency
POS / QR rendering rules
Render the returned qrString exactly, or display qrImage directly.
Do not alter or double-encode the QR payload.
For POS apps, render the QR locally.
Use the gateway-provided QR template/image if returned.
Payment confirmation
Use the Check Transaction API as backup verification when pushback is delayed or missing.

Poll every 3–5 seconds for interactive UI flows.
Stop when the transaction is approved, expired, or failed.
KHQR mobile behavior
If you want mobile KHQR deeplink flow, use:

payment_option = abapay_khqr_deeplink
The response should include:

abapay_deeplink
checkout_qr_url
If you want, I can also give you the exact POS request example format
