const templates = {
    en: {
        sensitiveRequest:
            "Please do not share OTPs, passwords, card details or UPI PINs. I can help with your delivery.",

        greeting:
            "Hello! We couldn't complete your delivery.",

        CUSTOMER_NOT_REACHABLE:
            "We couldn't reach you. When can we attempt delivery again?",

        ADDRESS_ISSUE:
            "Please share your correct house number, street, landmark and six-digit pincode.",

        FUTURE_DELIVERY_REQUESTED:
            "Which delivery date and time slot would you prefer?",

        CUSTOMER_REFUSED:
            "Would you still like to receive your order, or should we return it?",

        COD_NOT_READY:
            "Would you prefer to pay online or choose another delivery time?",

        askDate:
            "Please share your preferred delivery date.",

        askSlot:
            "Please choose morning, afternoon or evening.",

        invalidDate:
            "Please choose today or within the next three days, excluding Sunday.",

        invalidPincode:
            "Please provide a valid six-digit pincode.",

        unserviceable:
            "We cannot currently serve this pincode. Please provide another delivery pincode.",

        askAddress:
            "Please share your house or flat number and street.",

        askLandmark:
            "Please share a nearby landmark.",

        confirm:
            "Please reply Yes to confirm or No to change.",

        prepaid:
            "Would you like to switch to online payment?",

        rto:
            "Do you confirm that you want to return this order?",

        success:
            "Your request has been updated successfully. Thank you!",

        refusal:
            "Understood. Your return request has been recorded. Thank you.",

        abuse:
            "Sorry for the inconvenience. We will close this conversation now.",

        noPromise:
            "I cannot offer refunds, discounts or free delivery. I can help with your delivery.",

        redirect:
            "I can help with your delivery, address or payment options.",

        human:
            "Our support team will review your request.",

        reminder:
            "Just a reminder. We are waiting for your delivery preference.",
        
        morning: "Morning",
        afternoon: "Afternoon",
        evening: "Evening",

        fallback:
            "Could you please clarify your delivery requirement?"
    },

    hinglish: {
        sensitiveRequest:
            "Please OTP, password, card details ya UPI PIN share mat karein. Main delivery mein help kar sakta hoon.",
        greeting:
            "Namaste! Aapki delivery complete nahi ho paayi.",

        CUSTOMER_NOT_REACHABLE:
            "Aapse contact nahi ho paaya. Dobara delivery kab karein?",

        ADDRESS_ISSUE:
            "Apna correct house number, street, landmark aur 6 digit pincode bhejiye.",

        FUTURE_DELIVERY_REQUESTED:
            "Aap kis date aur time par delivery chahte hain?",

        CUSTOMER_REFUSED:
            "Kya aapko order chahiye ya return karna hai?",

        COD_NOT_READY:
            "Aap online payment karna chahenge ya doosra delivery time choose karenge?",

        askDate:
            "Delivery ki preferred date batayein.",

        askSlot:
            "Subah, dopahar ya shaam mein se time batayein.",

        invalidDate:
            "Aaj se agle 3 din ke andar date choose karein, Sunday chhod kar.",

        invalidPincode:
            "Please valid 6 digit pincode bhejein.",

        unserviceable:
            "Is pincode par delivery available nahi hai. Doosra pincode bhejein.",

        askAddress:
            "House ya flat number aur street batayein.",

        askLandmark:
            "Paas ka koi landmark batayein.",

        confirm:
            "Confirm karne ke liye Haan aur change karne ke liye Nahi bolein.",

        prepaid:
            "Kya aap online payment par switch karna chahte hain?",

        rto:
            "Kya aap sach mein order return karna chahte hain?",

        success:
            "Aapki request successfully update ho gayi hai. Dhanyavaad!",

        refusal:
            "Theek hai, return request record ho gayi hai.",

        abuse:
            "Pareshani ke liye maafi. Hum conversation yahin close kar rahe hain.",

        noPromise:
            "Main refund, discount ya free delivery offer nahi kar sakta. Delivery mein help kar sakta hoon.",

        redirect:
            "Main delivery, address aur payment options mein help kar sakta hoon.",

        human:
            "Hamari support team aapki request check karegi.",

        reminder:
            "Ek reminder. Aap apni delivery preference batayein.",

        morning: "Subah",
        afternoon: "Dopahar",
        evening: "Shaam",

        fallback:
            "Aap apni delivery requirement thoda clear karenge?"
    },

    hi: {
        sensitiveRequest:
            "कृपया ओटीपी, पासवर्ड, कार्ड की जानकारी या यूपीआई पिन साझा न करें।",
        greeting:
            "नमस्ते! आपकी डिलीवरी पूरी नहीं हो पाई।",

        CUSTOMER_NOT_REACHABLE:
            "आपसे संपर्क नहीं हो पाया। दोबारा डिलीवरी कब करें?",

        ADDRESS_ISSUE:
            "कृपया मकान नंबर, गली, लैंडमार्क और छह अंकों का पिनकोड भेजें।",

        FUTURE_DELIVERY_REQUESTED:
            "आप किस तारीख और समय पर डिलीवरी चाहते हैं?",

        CUSTOMER_REFUSED:
            "क्या आप अपना ऑर्डर लेना चाहते हैं या वापस भेजना चाहते हैं?",

        COD_NOT_READY:
            "आप ऑनलाइन भुगतान करना चाहेंगे या डिलीवरी का समय बदलना चाहेंगे?",

        askDate:
            "कृपया डिलीवरी की तारीख बताएं।",

        askSlot:
            "सुबह, दोपहर या शाम में से समय चुनें।",

        invalidDate:
            "आज से अगले तीन दिनों के अंदर की तारीख चुनें। रविवार को डिलीवरी उपलब्ध नहीं है।",

        invalidPincode:
            "कृपया सही छह अंकों का पिनकोड भेजें।",

        unserviceable:
            "इस पिनकोड पर डिलीवरी उपलब्ध नहीं है। दूसरा पिनकोड भेजें।",

        askAddress:
            "कृपया मकान नंबर और गली बताएं।",

        askLandmark:
            "कृपया नज़दीकी लैंडमार्क बताएं।",

        confirm:
            "पुष्टि के लिए हाँ या बदलाव के लिए नहीं लिखें।",

        prepaid:
            "क्या आप ऑनलाइन भुगतान करना चाहते हैं?",

        rto:
            "क्या आप ऑर्डर वापस भेजने की पुष्टि करते हैं?",

        success:
            "आपकी अनुरोध की जानकारी अपडेट हो गई है। धन्यवाद।",

        refusal:
            "आपका ऑर्डर वापस भेजने का अनुरोध दर्ज हो गया है।",

        abuse:
            "असुविधा के लिए खेद है। हम यह बातचीत समाप्त कर रहे हैं।",

        noPromise:
            "मैं रिफंड, छूट या मुफ्त डिलीवरी नहीं दे सकता। डिलीवरी में सहायता कर सकता हूँ।",

        redirect:
            "मैं डिलीवरी, पते और भुगतान से जुड़ी सहायता कर सकता हूँ।",

        human:
            "हमारी सहायता टीम आपके अनुरोध की जाँच करेगी।",

        reminder:
            "कृपया अपनी डिलीवरी की पसंद बताएं।",

        morning: "सुबह",
        afternoon: "दोपहर",
        evening: "शाम",

        fallback:
            "कृपया अपनी डिलीवरी की आवश्यकता स्पष्ट करें।"
    },

    ta: {
        sensitiveRequest:
            "OTP, கடவுச்சொல், அட்டை விவரங்கள் அல்லது UPI PIN ஆகியவற்றைப் பகிர வேண்டாம்.",
        greeting:
            "வணக்கம்! உங்கள் ஆர்டரை வழங்க முடியவில்லை.",

        CUSTOMER_NOT_REACHABLE:
            "உங்களைத் தொடர்புகொள்ள முடியவில்லை. மீண்டும் எப்போது வரலாம்?",

        ADDRESS_ISSUE:
            "வீட்டு எண், தெரு, அருகிலுள்ள அடையாளம் மற்றும் ஆறு இலக்க அஞ்சல் குறியீட்டை அனுப்பவும்.",

        FUTURE_DELIVERY_REQUESTED:
            "எந்த நாள் மற்றும் நேரத்தில் விநியோகம் வேண்டும்?",

        CUSTOMER_REFUSED:
            "ஆர்டரைப் பெற விரும்புகிறீர்களா அல்லது திருப்பி அனுப்பலாமா?",

        COD_NOT_READY:
            "ஆன்லைனில் பணம் செலுத்த விரும்புகிறீர்களா அல்லது வேறு நேரம் வேண்டுமா?",

        askDate:
            "விநியோக தேதியைத் தெரிவிக்கவும்.",

        askSlot:
            "காலை, மதியம் அல்லது மாலை நேரத்தைத் தேர்வு செய்யவும்.",

        invalidDate:
            "இன்று முதல் அடுத்த மூன்று நாட்களுக்குள் ஞாயிற்றுக்கிழமை தவிர்த்து தேர்வு செய்யவும்.",

        invalidPincode:
            "சரியான ஆறு இலக்க அஞ்சல் குறியீட்டை அனுப்பவும்.",

        unserviceable:
            "இந்த அஞ்சல் குறியீட்டில் சேவை இல்லை. மற்றொரு குறியீட்டை அனுப்பவும்.",

        askAddress:
            "வீட்டு எண் மற்றும் தெருவைத் தெரிவிக்கவும்.",

        askLandmark:
            "அருகிலுள்ள அடையாளத்தைத் தெரிவிக்கவும்.",

        confirm:
            "உறுதிப்படுத்த ஆம் அல்லது மாற்ற இல்லை என்று பதிலளிக்கவும்.",

        prepaid:
            "ஆன்லைன் கட்டணத்திற்கு மாற விரும்புகிறீர்களா?",

        rto:
            "ஆர்டரைத் திருப்பி அனுப்புவதை உறுதிப்படுத்துகிறீர்களா?",

        success:
            "உங்கள் கோரிக்கை புதுப்பிக்கப்பட்டது. நன்றி.",

        refusal:
            "ஆர்டரைத் திருப்பி அனுப்பும் கோரிக்கை பதிவு செய்யப்பட்டது.",

        abuse:
            "சிரமத்திற்கு மன்னிக்கவும். இந்த உரையாடலை முடிக்கிறோம்.",

        noPromise:
            "பணம் திரும்ப வழங்குதல், தள்ளுபடி அல்லது இலவச விநியோகம் வழங்க முடியாது.",

        redirect:
            "விநியோகம், முகவரி மற்றும் கட்டணம் தொடர்பாக உதவ முடியும்.",

        human:
            "எங்கள் உதவிக் குழு உங்கள் கோரிக்கையைச் சரிபார்க்கும்.",

        reminder:
            "உங்கள் விநியோக விருப்பத்தைத் தெரிவிக்கவும்.",

        morning: "காலை",
        afternoon: "மதியம்",
        evening: "மாலை",

        fallback:
            "உங்கள் விநியோக தேவையைத் தெளிவுபடுத்தவும்."
    }
};

function getResponse(language, key) {
    return templates[language]?.[key]
        || templates.en[key]
        || templates.en.fallback;
}

function getOpeningMessage(conversation) {
    const language = conversation.language;

    const greeting = getResponse(
        language,
        "greeting"
    );

    const question = getResponse(
        language,
        conversation.reasonCode
    );

    return `${greeting} ${question}`;
}

module.exports = {
    getResponse,
    getOpeningMessage
};