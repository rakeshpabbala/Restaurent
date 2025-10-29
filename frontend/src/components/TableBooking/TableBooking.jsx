import React, { useContext, useState } from 'react'
import './TableBooking.css'
import { StoreContext } from '../../Context/StoreContext'
import { toast } from 'react-toastify'
import axios from 'axios'

const TableBooking = () => {
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        guests: 2,
        date: '',
        time: '19:00',
        specialRequests: '',
        userPhone: ''
    })

    const { token, url, user } = useContext(StoreContext)

    const timeSlots = [
        '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
        '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'
    ]

    const onChangeHandler = (e) => {
        const { name, value } = e.target
        setFormData(prev => ({ ...prev, [name]: value }))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        
        if (!token) {
            toast.error("Please login to book a table")
            return
        }

        if (!formData.date) {
            toast.error("Please select a date")
            return
        }

        setLoading(true)

        try {
            const response = await axios.post(`${url}/api/table-booking/book`, {
                userId: user?._id,
                guests: parseInt(formData.guests),
                date: formData.date,
                time: formData.time,
                specialRequests: formData.specialRequests,
                userPhone: formData.userPhone,
                duration: 2
            }, {
                headers: { token }
            })

            if (response.data.success) {
                toast.success("Table booking request submitted successfully!")
                setFormData({
                    guests: 2,
                    date: '',
                    time: '19:00',
                    specialRequests: '',
                    userPhone: ''
                })
            }
        } catch (error) {
            console.error('Booking error:', error)
            toast.error(error.response?.data?.message || "Failed to book table")
        } finally {
            setLoading(false)
        }
    }

    // Set minimum date to today
    const today = new Date().toISOString().split('T')[0]

    return (
        <div className='table-booking'>
            <div className="booking-container">
                <h2>Book a Table</h2>
                <p className="subtitle">Reserve your table for a delightful dining experience</p>
                
                <form onSubmit={handleSubmit} className="booking-form">
                    <div className="form-group">
                        <label>Number of Guests *</label>
                        <select 
                            name="guests" 
                            value={formData.guests} 
                            onChange={onChangeHandler}
                            required
                            disabled={loading}
                        >
                            {[1,2,3,4,5,6,7,8,9,10].map(num => (
                                <option key={num} value={num}>{num} {num === 1 ? 'person' : 'people'}</option>
                            ))}
                        </select>
                    </div>

                    <div className="form-group">
                        <label>Date *</label>
                        <input 
                            type="date" 
                            name="date" 
                            value={formData.date} 
                            onChange={onChangeHandler}
                            min={today}
                            required
                            disabled={loading}
                        />
                    </div>

                    <div className="form-group">
                        <label>Time *</label>
                        <select 
                            name="time" 
                            value={formData.time} 
                            onChange={onChangeHandler}
                            required
                            disabled={loading}
                        >
                            {timeSlots.map(slot => (
                                <option key={slot} value={slot}>{slot}</option>
                            ))}
                        </select>
                    </div>

                    <div className="form-group">
                        <label>Phone Number *</label>
                        <input 
                            type="tel" 
                            name="userPhone" 
                            value={formData.userPhone} 
                            onChange={onChangeHandler}
                            placeholder="Your phone number"
                            required
                            disabled={loading}
                        />
                    </div>

                    <div className="form-group">
                        <label>Special Requests</label>
                        <textarea 
                            name="specialRequests" 
                            value={formData.specialRequests} 
                            onChange={onChangeHandler}
                            placeholder="Any special requirements or requests..."
                            rows="3"
                            disabled={loading}
                        />
                    </div>

                    <button 
                        type="submit" 
                        className={`submit-btn ${loading ? 'loading' : ''}`}
                        disabled={loading}
                    >
                        {loading ? 'Booking...' : 'Book Table'}
                    </button>
                </form>

                <div className="booking-info">
                    <h3>Restaurant Information</h3>
                    <p>📍 123 Food Street, City</p>
                    <p>⏰ Opening Hours: 11:00 AM - 10:00 PM</p>
                    <p>📞 Contact: +91 9876543210</p>
                </div>
            </div>
        </div>
    )
}

export default TableBooking