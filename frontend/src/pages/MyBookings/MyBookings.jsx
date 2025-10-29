import React, { useContext, useEffect, useState } from 'react'
import './MyBookings.css'
import axios from 'axios'
import { StoreContext } from '../../Context/StoreContext'
import { assets } from '../../assets/assets'
import { toast } from 'react-toastify'
import { useNavigate } from 'react-router-dom'

const MyBookings = () => {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const { url, token, user } = useContext(StoreContext)
  const navigate = useNavigate()

  const statusColors = {
    Pending: '#ffa500',
    Confirmed: '#28a745',
    Rejected: '#dc3545',
    Completed: '#007bff',
    Cancelled: '#6c757d'
  }

  // Improved function to get userId from multiple sources
  const getUserId = () => {
    // First try to get from user object
    if (user?._id) return user._id
    if (user?.id) return user.id
    
    // If user object doesn't have ID, try to decode from token
    if (token) {
      try {
        const payload = token.split('.')[1]
        const decodedPayload = JSON.parse(atob(payload))
        return decodedPayload.userId || decodedPayload.id || decodedPayload._id
      } catch (error) {
        console.error("Error decoding token:", error)
      }
    }
    
    return null
  }

  const fetchMyBookings = async () => {
    try {
      setLoading(true)
      
      if (!token) {
        toast.error("Please login to view your bookings")
        navigate('/')
        return
      }

      const userId = getUserId()
      
      if (!userId) {
        console.error('No user ID found - user:', user, 'token:', token ? 'present' : 'missing')
        toast.error("Unable to identify user. Please login again.")
        setBookings([])
        setLoading(false)
        return
      }

      console.log('🔍 Fetching bookings for userId:', userId)

      const response = await axios.post(
        `${url}/api/table-booking/user-bookings`,
        { userId },
        {
          headers: { 
            token: token,
            'Content-Type': 'application/json'
          }
        }
      )
      
      console.log('📦 Bookings API response:', response.data)
      
      if (response.data.success) {
        const bookingsData = response.data.data || []
        setBookings(bookingsData)
        console.log('✅ Found bookings:', bookingsData.length)
      } else {
        toast.error(response.data.message || "Error fetching bookings")
        setBookings([])
      }
    } catch (error) {
      console.error('❌ Error fetching bookings:', error)
      
      // Detailed error logging
      if (error.response) {
        console.error('Error response:', error.response.data)
        console.error('Error status:', error.response.status)
      } else if (error.request) {
        console.error('No response received:', error.request)
      }
      
      toast.error(error.response?.data?.message || "Failed to load bookings")
      setBookings([])
    } finally {
      setLoading(false)
    }
  }

  const cancelBooking = async (bookingId) => {
    if (!window.confirm("Are you sure you want to cancel this booking?")) {
      return
    }

    try {
      const userId = getUserId()
      if (!userId) {
        toast.error("Unable to identify user")
        return
      }

      const response = await axios.post(
        `${url}/api/table-booking/cancel`,
        { bookingId, userId },
        {
          headers: { token }
        }
      )

      if (response.data.success) {
        toast.success("Booking cancelled successfully")
        fetchMyBookings()
      } else {
        toast.error(response.data.message || "Failed to cancel booking")
      }
    } catch (error) {
      console.error('❌ Cancel booking error:', error)
      toast.error(error.response?.data?.message || "Failed to cancel booking")
    }
  }

  useEffect(() => {
    if (token) {
      fetchMyBookings()
    } else {
      setLoading(false)
      toast.error("Please login to view your bookings")
      navigate('/')
    }
  }, [token])

  // Redirect if no token
  if (!token) {
    return (
      <div className='my-bookings'>
        <div className="no-access">
          <h2>Access Denied</h2>
          <p>Please login to view your bookings</p>
          <button onClick={() => navigate('/')}>Go to Home</button>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className='my-bookings'>
        <h2>My Table Bookings</h2>
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading your bookings...</p>
        </div>
      </div>
    )
  }

  return (
    <div className='my-bookings'>
      <div className="bookings-header">
        <h2>My Table Bookings</h2>
        <button 
          className="new-booking-btn"
          onClick={() => navigate('/book-table')}
        >
          Book New Table
        </button>
      </div>

      <div className="bookings-container">
        {bookings && bookings.length > 0 ? (
          bookings.map((booking) => (
            <div key={booking._id} className='booking-card'>
              <div className="booking-info">
                <div className="booking-main">
                  <h3>Booking for {booking.guests} {booking.guests === 1 ? 'person' : 'people'}</h3>
                  <p className="booking-date">
                    📅 {new Date(booking.date).toLocaleDateString()} at ⏰ {booking.time}
                  </p>
                  {booking.tableNumber && (
                    <p className="table-number">🪑 Table No: {booking.tableNumber}</p>
                  )}
                </div>
                
                <div className="booking-status">
                  <span 
                    className="status-badge"
                    style={{ backgroundColor: statusColors[booking.status] }}
                  >
                    {booking.status}
                  </span>
                </div>
              </div>

              {booking.specialRequests && (
                <div className="special-requests">
                  <p><strong>Special Requests:</strong> {booking.specialRequests}</p>
                </div>
              )}

              <div className="booking-meta">
                <p className="booking-id">Booking ID: {booking._id?.substring(0, 8)}...</p>
                <p className="booking-created">
                  Booked on: {new Date(booking.createdAt).toLocaleDateString()}
                </p>
              </div>

              <div className="booking-actions">
                {(booking.status === 'Pending' || booking.status === 'Confirmed') && (
                  <button 
                    onClick={() => cancelBooking(booking._id)}
                    className="cancel-btn"
                  >
                    Cancel Booking
                  </button>
                )}
                
                {booking.status === 'Pending' && (
                  <span className="pending-note">
                    ⏳ Waiting for restaurant confirmation
                  </span>
                )}
                
                {booking.status === 'Confirmed' && (
                  <span className="confirmed-note">
                    ✅ Your table is confirmed!
                  </span>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="no-bookings">
            <img src={assets.calendar_icon || "📅"} alt="No bookings" />
            <h3>No table bookings found</h3>
            <p>You haven't made any table reservations yet.</p>
            <button 
              onClick={() => navigate('/book-table')}
              className="book-now-btn"
            >
              Book a Table Now
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default MyBookings