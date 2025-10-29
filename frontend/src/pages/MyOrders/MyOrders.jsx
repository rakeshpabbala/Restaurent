import React, { useContext, useEffect, useState } from 'react'
import './MyOrders.css'
import axios from 'axios'
import { StoreContext } from '../../Context/StoreContext';
import { assets } from '../../assets/assets';

const MyOrders = () => {
  
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const {url, token, currency, user} = useContext(StoreContext);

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

  const fetchOrders = async () => {
    try {
      setLoading(true);
      
      // Get userId from multiple sources
      let userId = user?._id || user?.id || getUserIdFromToken();
      
      if (!userId) {
        console.error('No userId found');
        setData([]);
        setLoading(false);
        return;
      }

      console.log('Fetching orders for userId:', userId);

      const requestBody = {
        userId: userId
      };

      console.log('Sending request body:', requestBody);

      const response = await axios.post(
        url + "/api/order/userorders", 
        requestBody, 
        {
          headers: { 
            token: token,
            'Content-Type': 'application/json'
          }
        }
      );
      
      console.log('Orders API response:', response.data);
      
      // Handle response structure
      if (response.data.success) {
        const ordersData = response.data.data || response.data.orders || [];
        setData(Array.isArray(ordersData) ? ordersData : []);
      } else {
        console.error('API returned success: false', response.data.message);
        setData([]);
      }
    } catch (error) {
      console.error('Error fetching orders:', error);
      
      // Log detailed error information
      if (error.response) {
        console.error('Error response data:', error.response.data);
        console.error('Error response status:', error.response.status);
        console.error('Error response headers:', error.response.headers);
      } else if (error.request) {
        console.error('No response received:', error.request);
      } else {
        console.error('Error message:', error.message);
      }
      
      setData([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) {
      fetchOrders();
    } else {
      setLoading(false);
      console.log('No token available');
    }
  }, [token])

  if (loading) {
    return (
      <div className='my-orders'>
        <h2>My Orders</h2>
        <div className="container">
          <div className="loading-state">
            <p>Loading your orders...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className='my-orders'>
      <h2>My Orders</h2>
      <div className="container">
        {data && data.length > 0 ? (
          data.map((order, index) => {
            // Add safety checks for all order properties
            const orderItems = order.items || [];
            const orderAmount = order.amount || 0;
            const orderStatus = order.status || 'Unknown';
            const orderDate = order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'Unknown date';
            
            return (
              <div key={order._id || `order-${index}`} className='my-orders-order'>
                <img src={assets.parcel_icon} alt="Order" />
                <div className="order-details">
                  <p className="order-items">
                    {orderItems.map((item, itemIndex) => {
                      const itemName = item.name || 'Unknown Item';
                      const itemQuantity = item.quantity || 0;
                      
                      if (itemIndex === orderItems.length - 1) {
                        return `${itemName} x ${itemQuantity}`;
                      } else {
                        return `${itemName} x ${itemQuantity}, `;
                      }
                    })}
                  </p>
                  <p className="order-amount">{currency}{orderAmount}</p>
                  <p className="order-count">Items: {orderItems.length}</p>
                  <p className="order-status">
                    <span className="status-dot">&#x25cf;</span> 
                    <b>{orderStatus}</b>
                  </p>
                  <p className="order-date">Ordered on: {orderDate}</p>
                </div>
                <button onClick={fetchOrders} className="track-btn">
                  Track Order
                </button>
              </div>
            );
          })
        ) : (
          <div className="no-orders">
            <img src={assets.parcel_icon} alt="No orders" />
            <h3>No orders found</h3>
            <p>You haven't placed any orders yet.</p>
            <button onClick={() => window.location.href = '/'} className="shop-btn">
              Start Shopping
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default MyOrders