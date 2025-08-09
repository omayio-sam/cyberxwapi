# External API Integration Guide

## Your Permanent API Key
```
a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6
```

## 1. JavaScript/Website Integration

### Simple JavaScript (Frontend)
```javascript
async function sendWhatsAppMessage(phoneNumber, message) {
    try {
        const response = await fetch('http://localhost:5000/api/send-message', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-Key': 'a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6'
            },
            body: JSON.stringify({
                to: phoneNumber,
                message: message
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            console.log('Message sent! ID:', result.messageId);
            return result.messageId;
        } else {
            console.error('Failed to send:', result.error);
            return null;
        }
    } catch (error) {
        console.error('Error:', error);
        return null;
    }
}

// Usage example
sendWhatsAppMessage('254713881613', 'Hello from my website!');
```

### jQuery Example
```javascript
$.ajax({
    url: 'http://localhost:5000/api/send-message',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'X-API-Key': 'a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6'
    },
    data: JSON.stringify({
        to: '254713881613',
        message: 'Hello from jQuery!'
    }),
    success: function(response) {
        if (response.success) {
            alert('Message sent! ID: ' + response.messageId);
        }
    },
    error: function(xhr, status, error) {
        alert('Error: ' + error);
    }
});
```

## 2. HTML Form Integration

### Contact Form Example
```html
<!DOCTYPE html>
<html>
<head>
    <title>WhatsApp Integration</title>
</head>
<body>
    <form id="messageForm">
        <label>Phone Number:</label>
        <input type="text" id="phoneNumber" placeholder="254713881613" required>
        
        <label>Message:</label>
        <textarea id="message" placeholder="Your message here" required></textarea>
        
        <button type="submit">Send WhatsApp Message</button>
    </form>

    <script>
        document.getElementById('messageForm').addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const phoneNumber = document.getElementById('phoneNumber').value;
            const message = document.getElementById('message').value;
            
            try {
                const response = await fetch('http://localhost:5000/api/send-message', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-API-Key': 'a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6'
                    },
                    body: JSON.stringify({
                        to: phoneNumber,
                        message: message
                    })
                });
                
                const result = await response.json();
                
                if (result.success) {
                    alert('Message sent successfully! ID: ' + result.messageId);
                    document.getElementById('messageForm').reset();
                } else {
                    alert('Failed to send message: ' + result.error);
                }
            } catch (error) {
                alert('Error: ' + error.message);
            }
        });
    </script>
</body>
</html>
```

## 3. cURL Command (Terminal/Command Line)
```bash
curl -X POST "http://localhost:5000/api/send-message" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6" \
  -d '{
    "to": "254713881613",
    "message": "Hello from cURL!"
  }'
```

## 4. Python Integration
```python
import requests
import json

def send_whatsapp_message(phone_number, message):
    url = "http://localhost:5000/api/send-message"
    
    headers = {
        "Content-Type": "application/json",
        "X-API-Key": "a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6"
    }
    
    data = {
        "to": phone_number,
        "message": message
    }
    
    try:
        response = requests.post(url, headers=headers, json=data)
        result = response.json()
        
        if result.get("success"):
            print(f"Message sent! ID: {result.get('messageId')}")
            return result.get('messageId')
        else:
            print(f"Failed to send: {result.get('error')}")
            return None
    except Exception as e:
        print(f"Error: {e}")
        return None

# Usage
send_whatsapp_message("254713881613", "Hello from Python!")
```

## 5. PHP Integration
```php
<?php
function sendWhatsAppMessage($phoneNumber, $message) {
    $url = "http://localhost:5000/api/send-message";
    
    $data = array(
        "to" => $phoneNumber,
        "message" => $message
    );
    
    $headers = array(
        "Content-Type: application/json",
        "X-API-Key: a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6"
    );
    
    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, $url);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    
    $response = curl_exec($ch);
    curl_close($ch);
    
    $result = json_decode($response, true);
    
    if ($result['success']) {
        echo "Message sent! ID: " . $result['messageId'];
        return $result['messageId'];
    } else {
        echo "Failed to send: " . $result['error'];
        return null;
    }
}

// Usage
sendWhatsAppMessage("254713881613", "Hello from PHP!");
?>
```

## Available Endpoints

### 1. /api/send-message
- **Method**: POST
- **Purpose**: Send WhatsApp messages
- **Headers**: 
  - `Content-Type: application/json`
  - `X-API-Key: your_api_key_here`
- **Body**:
  ```json
  {
    "to": "254713881613",
    "message": "Your message here"
  }
  ```

### 2. /api/whatsapp/send
- **Method**: POST
- **Purpose**: Alternative endpoint for sending messages
- **Same headers and body format as above**

## Security Notes

1. **Keep your API key secret** - Don't expose it in client-side code that users can see
2. **Use HTTPS in production** - Replace `http://localhost:5000` with your secure domain
3. **Server-side integration recommended** - For better security, call the API from your backend

## Quick Test

You can test your API key immediately with this simple HTML file:

```html
<!DOCTYPE html>
<html>
<head><title>Quick Test</title></head>
<body>
    <button onclick="testAPI()">Test API Key</button>
    <div id="result"></div>
    
    <script>
        async function testAPI() {
            try {
                const response = await fetch('http://localhost:5000/api/send-message', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-API-Key': 'a8473577995450d2d83f213fcbc0150f2a0445814a36825b5389c0628133bfd6'
                    },
                    body: JSON.stringify({
                        to: '254713881613',
                        message: 'API Test Message'
                    })
                });
                
                const result = await response.json();
                document.getElementById('result').innerHTML = JSON.stringify(result, null, 2);
            } catch (error) {
                document.getElementById('result').innerHTML = 'Error: ' + error.message;
            }
        }
    </script>
</body>
</html>
```

## Important Notes

- **Your API key never changes** - Use the same key for all integrations
- **Phone number format**: Use international format (e.g., 254713881613)
- **Rate limits**: Be mindful of sending too many messages quickly
- **Response format**: Always check the `success` field in the response