var llm_model = 'unknown';
var messageHistory = [];
var select = document.getElementById('llm-model-list');
var base_url = ''
var api_key = ''

document.getElementById('apply-button').addEventListener('click', function() {
    llm_model = document.getElementById('llm-model-list').value;
            var modal = document.getElementById('myModal');
    modal.style.display = 'block';
});
document.getElementById('closeModal').addEventListener('click', () => {
        var modal = document.getElementById('myModal');
        modal.style.display = 'none';
});
document.getElementById('send-button').addEventListener('click', function() {
    var messageInput = document.getElementById('message-input');
    var messageText = messageInput.value.trim();
    // 以下代码保持注释状态，因为不清楚是否需要启用
    // if (messageText === null) {
    //     return;
    // }
    // if (ip_address.length === 0) {
    //     return;
    // }
    // if ((ip_address !== 'localhost') && (isValidIPv4Address(ip_address) === false) && (isValidIPv6Address(ip_address) === false)) {
    //     return;
    // }
    var messageContainer = document.createElement('div');
    messageContainer.className = 'message sent';
    var messageTextContainer = document.createElement('div');
    messageTextContainer.className = 'message-text';
    messageTextContainer.textContent = messageText;
    messageContainer.appendChild(messageTextContainer);
    document.querySelector('.chat-messages').appendChild(messageContainer);
    messageInput.value = '';
    messageInput.focus();
    var chatMessages = document.querySelector('.chat-messages');
    chatMessages.scrollTop = chatMessages.scrollHeight;
    var receivedMessageContainer = document.createElement('div');
    receivedMessageContainer.className = 'message received';
    var receivedIconContainer = document.createElement('div');
    receivedIconContainer.className = 'icon';
    receivedIconContainer.style.backgroundImage = 'url(https://cdn.deepseek.com/chat/icon.png)';
    var receivedMessageTextContainer = document.createElement('div');
    receivedMessageTextContainer.className = 'message-text';
    receivedMessageContainer.appendChild(receivedIconContainer);
    receivedMessageContainer.appendChild(receivedMessageTextContainer);
    document.querySelector('.chat-messages').appendChild(receivedMessageContainer);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    send_message(receivedMessageTextContainer, messageText);
});

function send_message(receivedMessageTextContainer, messageText) {
    if (select.options.length > 0) {
        llm_model = select.options[0].value;
    }
{
            try {
                // 调用 C# 方法获取数据（同步）
                const data = window.external.GetData();
messageText=data+messageText;
console.log("同步");
                console.log(data);
                // 异步调用（通过回调）
                window.external.GetDataAsync("jsCallback");
            } catch (e) {
               //  alert("错误: " + e.message);
            }
        }

        // C# 异步回调的 JavaScript 函数
        function jsCallback(data) {
console.log("异步回调");
            console.log(data);
        }
    messageHistory.push({
        role: 'user',
        content: messageText
    });

    var xhr = new XMLHttpRequest();
    xhr.open('POST', 'http://127.0.0.1:11434/api/chat', true);
    xhr.setRequestHeader('Content-Type', 'application/json');

    var fullMessage = '';
    var buffer = '';
    var chatMessages = document.querySelector('.chat-messages');

    // 监听进度事件，实现流式输出
    xhr.onprogress = function(event) {
        if (event.lengthComputable) {
            // 数据长度可计算
        }
        var newData = xhr.responseText.slice(buffer.length);
        buffer = xhr.responseText;

        var chunks = newData.split('\n');
        for (var i = 0; i < chunks.length; i++) {
            var chunk = chunks[i].trim();
            if (chunk) {
                try {
                    var jsonResponse = JSON.parse(chunk);
                    if (jsonResponse.message && jsonResponse.message.content) {
                        fullMessage += jsonResponse.message.content;
                        receivedMessageTextContainer.textContent += jsonResponse.message.content;
                        chatMessages.scrollTop = chatMessages.scrollHeight;
                    }
                } catch (e) {
                    // JSON 解析错误，忽略并继续缓冲
                }
            }
        }
    };

    xhr.onreadystatechange = function() {
        if (xhr.readyState === 4) {
            if (xhr.status === 200) {
                messageHistory.push({
                    role: 'assistant',
                    content: fullMessage
                });
            } else {
                console.error('Error:', xhr.statusText);
            }
        }
    };

    xhr.send(JSON.stringify({
        model: llm_model,
        messages: messageHistory
    }));
}

function fetchModels() {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', 'http://127.0.0.1:11434/api/tags', true);
    xhr.onreadystatechange = function() {
        if (xhr.readyState === 4) {
            if (xhr.status === 200) {
                try {
                    var data = JSON.parse(xhr.responseText);
                    var models = data.models || [];
                    if (Object.prototype.toString.call(models) === '[object Array]') {
                        for (var i = 0; i < models.length; i++) {
                            var model = models[i];
                            var modelName = model.name;
                            var option = document.createElement('option');
                            option.value = modelName;
                            option.textContent = modelName;
                            select.appendChild(option);
                        }
                    } else {
                        console.error('The "models" property in the response is not an array:', models);
                    }
                } catch (error) {
                    console.error('Error fetching models:', error);
                }
            } else {
                console.error('HTTP error! status: ' + xhr.status);
            }
        }
    };
    xhr.send();
}

window.addEventListener('load', fetchModels);