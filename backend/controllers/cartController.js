import userModel from "../models/userModel.js"

// add to user cart  
const addToCart = async (req, res) => {
   try {
      const { userId, itemId } = req.body;
      
      if (!userId || !itemId) {
         return res.json({ success: false, message: "User ID and Item ID are required" });
      }

      let userData = await userModel.findById(userId);
      if (!userData) {
         return res.json({ success: false, message: "User not found" });
      }

      let cartData = userData.cartData || {};
      
      if (!cartData[itemId]) {
         cartData[itemId] = 1;
      } else {
         cartData[itemId] += 1;
      }
      
      await userModel.findByIdAndUpdate(userId, { cartData });
      res.json({ success: true, message: "Added To Cart", cartData });
   } catch (error) {
      console.log(error);
      res.json({ success: false, message: "Error adding to cart" });
   }
}

// remove food from user cart
const removeFromCart = async (req, res) => {
   try {
      const { userId, itemId } = req.body;
      
      if (!userId || !itemId) {
         return res.json({ success: false, message: "User ID and Item ID are required" });
      }

      let userData = await userModel.findById(userId);
      if (!userData) {
         return res.json({ success: false, message: "User not found" });
      }

      let cartData = userData.cartData || {};
      
      if (cartData[itemId] > 0) {
         cartData[itemId] -= 1;
         // Remove item if quantity becomes 0
         if (cartData[itemId] === 0) {
            delete cartData[itemId];
         }
      }
      
      await userModel.findByIdAndUpdate(userId, { cartData });
      res.json({ success: true, message: "Removed From Cart", cartData });
   } catch (error) {
      console.log(error);
      res.json({ success: false, message: "Error removing from cart" });
   }
}

// get user cart
const getCart = async (req, res) => {
   try {
      const { userId } = req.body;
      
      if (!userId) {
         return res.json({ success: false, message: "User ID is required" });
      }

      let userData = await userModel.findById(userId);
      if (!userData) {
         return res.json({ success: false, message: "User not found" });
      }

      let cartData = userData.cartData || {};
      res.json({ success: true, cartData });
   } catch (error) {
      console.log(error);
      res.json({ success: false, message: "Error fetching cart" });
   }
}

export { addToCart, removeFromCart, getCart }