Yes. The e-commerce checkout flow uses the Purchase/Create Transaction API first, then checkout, then confirmation.

Main flow
Customer places an order on the merchant website.
Merchant backend creates a unique tran_id.
Merchant sends a Purchase/Create Transaction request to PayWay.
PayWay returns the checkout response.
Merchant opens the hosted checkout / popup / QR / deeplink on the frontend.
Customer completes payment.
PayWay sends pushback to return_url.
Merchant confirms the final status with Check Transaction API if needed.
Merchant updates the order as paid only after confirmation.
Required API flow
Purchase/Create Transaction API: start the payment
Check Transaction API: confirm payment status
Pushback/webhook: receive payment result from PayWay
Common request fields
merchant_id
tran_id
amount
currency
payment_option
payment_gate = 0
return_url
continue_success_url
hash
Frontend setup
If using the checkout JS plugin, include:

HTML, XML
<script src="https://checkout.payway.com.kh/plugins/checkout2-0.js"></script>

And for deeplink behavior, include target='aba_webservice' in the form body.

Confirmation
Use Check Transaction API to verify the final payment status before marking the order complete

### checkout js packages json

function abaCheckoutInclude(file) {
var script = document.createElement('script')
script.src = file
script.type = 'text/javascript'
script.defer = true

document.head.appendChild(script)
}

// url production
const _aba_checkout_baseUrl = 'https://checkout.payway.com.kh'

let _aba_checkout_src = document.currentScript.src

let _aba_checkout_params = new URL(_aba_checkout_src).searchParams

var _aba_checkout_noCatch = 168 //+new Date();

if (_aba_checkout_params.get('hide-close') === '1' || _aba_checkout_params.get('hide-close') === '2') {
_aba_checkout_params = `?n=${_aba_checkout_noCatch}&hide-close=${_aba_checkout_params.get('hide-close')}`
} else {
_aba_checkout_params = `?n=${_aba_checkout_noCatch}`
}

/* Include Many js files _/
abaCheckoutInclude(`${_aba_checkout_baseUrl}/plugins/bs.js`)
abaCheckoutInclude(`${_aba_checkout_baseUrl}/plugins/bridge.js`)
/_ ABA Pay only: loaded immediately rather than inside the timeout below, so the merchant's
payment list is filtered before the customer can interact with it. Loaded only inside the
ABA Mobile webview (user agent contains 'abamobile'). */
if ((navigator.userAgent || '').toLowerCase().indexOf('abamobile') !== -1) {
abaCheckoutInclude(`${_aba_checkout_baseUrl}/plugins/aba-pay-only.js${_aba_checkout_params}`)
}
setTimeout(() => {
abaCheckoutInclude(`${_aba_checkout_baseUrl}/plugins/checkout.prod.js${_aba_checkout_params}`)
}, 1000)
