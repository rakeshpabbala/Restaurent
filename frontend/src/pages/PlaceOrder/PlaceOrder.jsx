import React, { useContext, useEffect, useState } from 'react'
import './PlaceOrder.css'
import { StoreContext } from '../../Context/StoreContext'
import { assets } from '../../assets/assets';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';

const PlaceOrder = () => {
    const [payment, setPayment] = useState("cod")
    const [loading, setLoading] = useState(false)
    const [razorpayLoaded, setRazorpayLoaded] = useState(false)
    const [data, setData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        street: "",
        city: "",
        state: "",
        zipcode: "",
        country: "",
        phone: ""
    })

    const { getTotalCartAmount, token, food_list, cartItems, url, setCartItems, currency, deliveryCharge, user } = useContext(StoreContext);
    const navigate = useNavigate();

    // Razorpay key
    const RAZORPAY_KEY = "rzp_test_RKFuanS5TWeeN2";

    // Redirect if not authenticated or cart is empty
    useEffect(() => {
        if (!token) {
            toast.error("To place an order, please sign in first");
            navigate('/cart');
            return;
        }
        
        if (getTotalCartAmount() === 0) {
            toast.error("Your cart is empty");
            navigate('/cart');
        }

        // Pre-fill user data if available
        if (user) {
            setData(prev => ({
                ...prev,
                firstName: user.name?.split(' ')[0] || "",
                lastName: user.name?.split(' ')[1] || "",
                email: user.email || ""
            }));
        }
    }, [token, getTotalCartAmount, navigate, user])

    const onChangeHandler = (event) => {
        const name = event.target.name
        const value = event.target.value
        setData(data => ({ ...data, [name]: value }))
    }

    // Get userId from JWT token
    const getUserIdFromToken = () => {
        if (!token) return null;
        try {
            const payload = token.split('.')[1];
            const decodedPayload = JSON.parse(atob(payload));
            return decodedPayload.userId || decodedPayload.id || decodedPayload._id;
        } catch (error) {
            console.error("Error decoding token:", error);
            return null;
        }
    }

    const placeOrder = async (e) => {
        e.preventDefault();
        
        if (!token) {
            toast.error("Please login to place an order");
            return;
        }

        if (getTotalCartAmount() === 0) {
            toast.error("Your cart is empty");
            return;
        }

        // Check if Razorpay is loaded for online payment
        if (payment === "razorpay" && !razorpayLoaded) {
            toast.error("Payment system is still loading. Please wait a moment.");
            return;
        }

        setLoading(true);

        try {
            let orderItems = [];
            food_list.forEach((item) => {
                if (cartItems[item._id] > 0) {
                    let itemInfo = { ...item };
                    itemInfo["quantity"] = cartItems[item._id];
                    orderItems.push(itemInfo);
                }
            })

            // Get userId
            let userId = user?._id || user?.id || getUserIdFromToken();

            if (!userId) {
                toast.error("Unable to get user information. Please login again.");
                setLoading(false);
                return;
            }

            const totalAmount = getTotalCartAmount() + deliveryCharge;

            // Ensure amount is integer and valid for Razorpay
            const razorpayAmount = Math.round(totalAmount * 100);
            console.log('💰 Total amount:', totalAmount, 'Razorpay amount (paise):', razorpayAmount);

            // Validate amount for Razorpay (minimum 100 paise = 1 INR)
            if (razorpayAmount < 100) {
                toast.error("Amount must be at least ₹1 for Razorpay payment");
                setLoading(false);
                return;
            }

            const razorpayOrderData = {
                amount: razorpayAmount,
                currency: "INR"
            };

            const fullOrderData = {
                address: data,
                items: orderItems,
                amount: totalAmount,
                paymentMethod: payment,
                userId: userId
            };

            console.log('🛒 Placing order with data:', fullOrderData);

            if (payment === "razorpay") {
                await handleRazorpayPayment(razorpayOrderData, fullOrderData);
            } else {
                await handleCodPayment(fullOrderData);
            }
        } catch (error) {
            console.error("Order placement error:", error);
            handleOrderError(error);
        }
    }

    const handleRazorpayPayment = async (razorpayOrderData, fullOrderData) => {
        try {
            console.log('💰 Creating Razorpay order with data:', razorpayOrderData);
            
            // First check Razorpay configuration
            const configCheck = await axios.get(url + "/api/order/razorpay-config");
            console.log('🔧 Razorpay config check:', configCheck.data);
            
            if (!configCheck.data.success || configCheck.data.status !== 'READY') {
                toast.error("Payment system is not configured properly. Please try COD.");
                setLoading(false);
                return;
            }
            
            const orderResponse = await axios.post(
                url + "/api/order/razorpay-create-order",
                razorpayOrderData,
                { 
                    headers: { token },
                    timeout: 15000 
                }
            );
            
            console.log('✅ Razorpay order response:', orderResponse.data);

            if (orderResponse.data.success) {
                const { order } = orderResponse.data;
                
                // Validate order data
                if (!order || !order.id) {
                    throw new Error("Invalid order response from server");
                }
                
                openRazorpayPopup(order, fullOrderData);
            } else {
                toast.error(orderResponse.data.message || "Failed to create payment order");
                setLoading(false);
            }
        } catch (error) {
            console.error('❌ Razorpay order creation failed:', error);
            
            // Check if it's a specific Razorpay error
            if (error.response?.data?.message?.includes("key_id") || 
                error.response?.data?.error?.includes("key_id") ||
                error.response?.data?.message?.includes("configuration") ||
                error.response?.data?.error?.includes("authentication")) {
                toast.error("Payment gateway configuration error. Please try COD or contact support.");
                setLoading(false);
                return;
            }
            
            if (error.response?.data?.message) {
                toast.error(error.response.data.message);
            } else {
                toast.error("Payment system temporarily unavailable. Please try Cash on Delivery.");
            }
            setLoading(false);
        }
    }

    const openRazorpayPopup = (order, fullOrderData) => {
        if (!window.Razorpay) {
            toast.error("Payment system not loaded. Please refresh the page.");
            setLoading(false);
            return;
        }

        // Ensure amount is integer and validate
        const amount = parseInt(order.amount);
        if (isNaN(amount) || amount < 100) {
            toast.error("Invalid payment amount");
            setLoading(false);
            return;
        }

        const options = {
            key: RAZORPAY_KEY,
            amount: amount,
            currency: order.currency || "INR",
            name: "Tomato Food Delivery",
            description: "Food Order Payment",
            order_id: order.id,
            handler: async function (response) {
                try {
                    console.log('✅ Payment successful:', response);
                    
                    // Validate payment response
                    if (!response.razorpay_payment_id || !response.razorpay_order_id || !response.razorpay_signature) {
                        throw new Error("Incomplete payment response");
                    }
                    
                    const verificationResponse = await axios.post(
                        url + "/api/order/razorpay-verify-payment",
                        {
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_signature: response.razorpay_signature,
                            orderData: fullOrderData,
                        },
                        { 
                            headers: { token },
                            timeout: 15000 
                        }
                    );

                    console.log('🔍 Payment verification response:', verificationResponse.data);

                    if (verificationResponse.data.success) {
                        navigate("/myorders");
                        toast.success("Order placed successfully!");
                        setCartItems({});
                    } else {
                        toast.error(verificationResponse.data.message || "Payment verification failed");
                        setLoading(false);
                    }
                } catch (error) {
                    console.error("❌ Payment verification error:", error);
                    toast.error("Payment verification failed. Please contact support.");
                    setLoading(false);
                }
            },
            prefill: {
                name: data.firstName + " " + data.lastName,
                email: data.email,
                contact: data.phone,
            },
            theme: {
                color: "#E21818"
            },
            notes: {
                address: `${data.street}, ${data.city}, ${data.state} - ${data.zipcode}`,
                order_type: "food_delivery"
            },
            modal: {
                ondismiss: function() {
                    console.log('Payment modal closed by user');
                    setLoading(false);
                }
            }
        };

        console.log('🎯 Razorpay options:', options);

        try {
            const rzp1 = new window.Razorpay(options);
            
            rzp1.on('payment.failed', function (response) {
                console.error('❌ Payment failed:', response.error);
                let errorMsg = 'Payment failed. Please try again.';
                if (response.error && response.error.description) {
                    errorMsg = `Payment failed: ${response.error.description}`;
                }
                toast.error(errorMsg);
                setLoading(false);
            });

            rzp1.open();
        } catch (error) {
            console.error('❌ Error opening Razorpay:', error);
            toast.error("Failed to initialize payment. Please try again.");
            setLoading(false);
        }
    }

    const handleCodPayment = async (fullOrderData) => {
        try {
            console.log('📦 Placing COD order...');
            
            const response = await axios.post(
                url + "/api/order/placecod", 
                fullOrderData, 
                { 
                    headers: { token },
                    timeout: 10000 
                }
            );
            
            console.log('✅ COD order response:', response.data);
            
            if (response.data.success) {
                navigate("/myorders");
                toast.success("Order placed successfully!");
                setCartItems({});
            } else {
                toast.error(response.data.message || "Failed to place order");
                setLoading(false);
            }
        } catch (error) {
            console.error('❌ COD order error:', error);
            throw error;
        }
    }

    const handleOrderError = (error) => {
        if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
            toast.error("Network error. Please check your connection.");
        } else if (error.name === 'AbortError') {
            toast.error("Request timeout. Please try again.");
        } else if (error.response) {
            if (error.response.status === 401) {
                toast.error("Session expired. Please login again.");
                navigate('/login');
            } else if (error.response.data?.message) {
                toast.error(error.response.data.message);
            } else {
                toast.error("Something went wrong. Please try again.");
            }
        } else {
            toast.error("An unexpected error occurred.");
        }
        setLoading(false);
    }

    // Load Razorpay script
    useEffect(() => {
        const loadRazorpay = () => {
            return new Promise((resolve) => {
                if (window.Razorpay) {
                    console.log('✅ Razorpay SDK already loaded');
                    setRazorpayLoaded(true);
                    resolve(true);
                    return;
                }

                const script = document.createElement('script');
                script.src = 'https://checkout.razorpay.com/v1/checkout.js';
                script.async = true;
                script.onload = () => {
                    console.log("✅ Razorpay SDK loaded successfully");
                    setRazorpayLoaded(true);
                    resolve(true);
                };
                script.onerror = () => {
                    console.error("❌ Failed to load Razorpay SDK");
                    setRazorpayLoaded(false);
                    resolve(false);
                };
                document.body.appendChild(script);
            });
        };

        // Always load Razorpay when component mounts
        loadRazorpay();
    }, []);

    if (!token || getTotalCartAmount() === 0) {
        return (
            <div className='place-order'>
                <div className="place-order-loading">
                    <p>Redirecting...</p>
                </div>
            </div>
        );
    }

    return (
        <form onSubmit={placeOrder} className='place-order'>
            <div className="place-order-left">
                <p className='title'>Delivery Information</p>
                <div className="multi-field">
                    <input 
                        type="text" 
                        name='firstName' 
                        onChange={onChangeHandler} 
                        value={data.firstName} 
                        placeholder='First name' 
                        required 
                        disabled={loading}
                    />
                    <input 
                        type="text" 
                        name='lastName' 
                        onChange={onChangeHandler} 
                        value={data.lastName} 
                        placeholder='Last name' 
                        required 
                        disabled={loading}
                    />
                </div>
                <input 
                    type="email" 
                    name='email' 
                    onChange={onChangeHandler} 
                    value={data.email} 
                    placeholder='Email address' 
                    required 
                    disabled={loading}
                />
                <input 
                    type="text" 
                    name='street' 
                    onChange={onChangeHandler} 
                    value={data.street} 
                    placeholder='Street' 
                    required 
                    disabled={loading}
                />
                <div className="multi-field">
                    <input 
                        type="text" 
                        name='city' 
                        onChange={onChangeHandler} 
                        value={data.city} 
                        placeholder='City' 
                        required 
                        disabled={loading}
                    />
                    <input 
                        type="text" 
                        name='state' 
                        onChange={onChangeHandler} 
                        value={data.state} 
                        placeholder='State' 
                        required 
                        disabled={loading}
                    />
                </div>
                <div className="multi-field">
                    <input 
                        type="text" 
                        name='zipcode' 
                        onChange={onChangeHandler} 
                        value={data.zipcode} 
                        placeholder='Zip code' 
                        required 
                        disabled={loading}
                    />
                    <input 
                        type="text" 
                        name='country' 
                        onChange={onChangeHandler} 
                        value={data.country} 
                        placeholder='Country' 
                        required 
                        disabled={loading}
                    />
                </div>
                <input 
                    type="text" 
                    name='phone' 
                    onChange={onChangeHandler} 
                    value={data.phone} 
                    placeholder='Phone' 
                    required 
                    disabled={loading}
                />
            </div>
            <div className="place-order-right">
                <div className="cart-total">
                    <h2>Cart Totals</h2>
                    <div>
                        <div className="cart-total-details"><p>Subtotal</p><p>{currency}{getTotalCartAmount()}</p></div>
                        <hr />
                        <div className="cart-total-details"><p>Delivery Fee</p><p>{currency}{getTotalCartAmount() === 0 ? 0 : deliveryCharge}</p></div>
                        <hr />
                        <div className="cart-total-details"><b>Total</b><b>{currency}{getTotalCartAmount() === 0 ? 0 : getTotalCartAmount() + deliveryCharge}</b></div>
                    </div>
                </div>
                <div className="payment">
                    <h2>Payment Method</h2>
                    <div onClick={() => !loading && setPayment("cod")} className="payment-option">
                        <img src={payment === "cod" ? assets.checked : assets.un_checked} alt="" />
                        <p>COD (Cash on delivery)</p>
                    </div>
                    <div onClick={() => !loading && setPayment("razorpay")} className="payment-option">
                        <img src={payment === "razorpay" ? assets.checked : assets.un_checked} alt="" />
                        <p>Razorpay (Credit / Debit / UPI)</p>
                        {!razorpayLoaded && payment === "razorpay" && (
                            <span className="loading-text">Loading payment system...</span>
                        )}
                    </div>
                </div>
                <button 
                    className={`place-order-submit ${loading ? 'loading' : ''}`} 
                    type='submit'
                    disabled={loading || (payment === "razorpay" && !razorpayLoaded)}
                >
                    {loading ? 'Processing...' : 
                     payment === "cod" ? "Place Order" : "Proceed To Payment"}
                </button>
                
                {loading && (
                    <div className="loading-message">
                        <p>Please wait while we process your order...</p>
                        {payment === "razorpay" && <p>You will be redirected to payment gateway</p>}
                    </div>
                )}
            </div>
        </form>
    )
}

export default PlaceOrder