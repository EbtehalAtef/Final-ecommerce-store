# API tests

Run them with:

    cd api
    npm test

They start a throwaway MongoDB (in memory, replica set, so the checkout
transactions work), point the API at it, and go through the main flows over
HTTP: signup and login, the product list, the cart, a coupon, cash on delivery
checkout, a wallet transfer waiting for the admin, order status changes, a
return, staff permissions, gift cards and a 404.

Nothing touches the real database: the test database lives in a temp folder and
is thrown away when the run ends. No mail is sent.
