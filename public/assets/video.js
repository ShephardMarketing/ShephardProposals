document.querySelectorAll('.vplay').forEach(function(b){
  b.addEventListener('click',function(){
    var f=document.createElement('iframe');
    f.allow='autoplay; fullscreen; picture-in-picture; encrypted-media';f.allowFullscreen=true;
    f.src=b.dataset.yt?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(b.dataset.yt)+'?autoplay=1&rel=0&playsinline=1':'https://player.vimeo.com/video/'+encodeURIComponent(b.dataset.vimeo)+'?autoplay=1';
    b.replaceWith(f);
  });
});
