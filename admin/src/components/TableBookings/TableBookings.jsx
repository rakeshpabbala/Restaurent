import React, { useEffect, useState } from 'react'
import './TableBookings.css'
import { toast } from 'react-toastify'
import axios from 'axios'
import { assets, url } from '../../assets/assets'

const TableBookings = () => {
    const [bookings, setBookings] = useState([])
    const [loading, setLoading] = useState(true)

    const statusColors = {
        Pending: 'orange',
        Confirmed: 'green',
        Rejected: 'red',
        Completed: 'blue',
        Cancelled: 'gray'
    }

    const fetchAllBookings = async () => {
        try {
            const response = await axios.get(`${url}/api/table-booking/all`)
            if (response.data.success) {
                setBookings(response.data.data.reverse())
            } else {
                toast.error("Error fetching bookings")
            }
        } catch (error) {
            console.error('Error:', error)
            toast.error("Error fetching bookings")
        } finally {
            setLoading(false)
        }
    }

    const updateBookingStatus = async (bookingId, status, tableNumber = null) => {
        try {
            const response = await axios.post(`${url}/api/table-booking/status`, {
                bookingId,
                status,
                tableNumber
            })
            
            if (response.data.success) {
                toast.success(`Booking ${status.toLowerCase()} successfully`)
                await fetchAllBookings()
            }
        } catch (error) {
            console.error('Error:', error)
            toast.error("Error updating booking")
        }
    }

    useEffect(() => {
        fetchAllBookings()
    }, [])

    if (loading) {
        return (
            <div className='table-bookings'>
                <h3>Table Bookings</h3>
                <div className="loading">Loading bookings...</div>
            </div>
        )
    }

    return (
        <div className='table-bookings add'>
            <h3>Table Bookings Management</h3>
            
            <div className="bookings-stats">
                <div className="stat-card">
                    <h4>Total Bookings</h4>
                    <p>{bookings.length}</p>
                </div>
                <div className="stat-card">
                    <h4>Pending</h4>
                    <p>{bookings.filter(b => b.status === 'Pending').length}</p>
                </div>
                <div className="stat-card">
                    <h4>Confirmed</h4>
                    <p>{bookings.filter(b => b.status === 'Confirmed').length}</p>
                </div>
            </div>

            <div className="bookings-list">
                {bookings.map((booking) => (
                    <div key={booking._id} className='booking-item'>
                        <div className="booking-header">
                            <div className="user-info">
                                <p className="user-name">{booking.userName}</p>
                                <p className="user-contact">{booking.userEmail} • {booking.userPhone}</p>
                            </div>
                            <div className="booking-meta">
                                <p className="booking-date">
                                    {new Date(booking.date).toLocaleDateString()} at {booking.time}
                                </p>
                                <p className="guests">{booking.guests} guests • {booking.duration} hours</p>
                            </div>
                        </div>

                        <div className="booking-details">
                            {booking.specialRequests && (
                                <p className="special-requests">
                                    <strong>Special Requests:</strong> {booking.specialRequests}
                                </p>
                            )}
                            
                            {booking.tableNumber && (
                                <p className="table-number">
                                    <strong>Table No:</strong> {booking.tableNumber}
                                </p>
                            )}
                        </div>

                        <div className="booking-actions">
                            <div className="status-badge" style={{ backgroundColor: statusColors[booking.status] }}>
                                {booking.status}
                            </div>
                            
                            {booking.status === 'Pending' && (
                                <div className="action-buttons">
                                    <button 
                                        onClick={() => {
                                            const tableNumber = prompt('Enter table number:')
                                            if (tableNumber) {
                                                updateBookingStatus(booking._id, 'Confirmed', parseInt(tableNumber))
                                            }
                                        }}
                                        className="btn-confirm"
                                    >
                                        Confirm
                                    </button>
                                    <button 
                                        onClick={() => updateBookingStatus(booking._id, 'Rejected')}
                                        className="btn-reject"
                                    >
                                        Reject
                                    </button>
                                </div>
                            )}
                            
                            {booking.status === 'Confirmed' && (
                                <div className="action-buttons">
                                    <button 
                                        onClick={() => updateBookingStatus(booking._id, 'Completed')}
                                        className="btn-complete"
                                    >
                                        Mark Complete
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default TableBookings